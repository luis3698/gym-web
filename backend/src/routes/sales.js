const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, optionalString, VALID_PAYMENT_METHODS } = require('../utils');

// Tope por línea: protege contra cantidades absurdas enviadas directamente a la API.
const MAX_ITEM_QUANTITY = 10000;

const router = express.Router();

router.use(requireAuth, requireRole('ADMIN', 'CAJA'));

// RF-005: autocompletar comprador por número de identidad
router.get('/lookup-buyer', async (req, res) => {
  const { document } = req.query;
  if (!document) return res.status(400).json({ error: 'Debe indicar un número de identidad.' });
  const client = await prisma.client.findUnique({ where: { documentId: String(document) } });
  if (!client) return res.json({ client: null });
  res.json({ client: { id: client.id, firstName: client.firstName, lastName: client.lastName, phone: client.phone, documentId: client.documentId } });
});

// RF-005 (propuesto): historial de ventas registradas
router.get('/', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 200, 500);
  const sales = await prisma.sale.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      items: { include: { product: true } },
      seller: { select: { id: true, firstName: true, lastName: true, role: true } },
    },
  });
  res.json({ sales });
});

// RF-005: registrar venta (carrito -> checkout)
router.post('/', async (req, res) => {
  const { items, buyerDocument, buyerName, buyerPhone, paymentMethod } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'El carrito está vacío.' });
  }
  const doc = optionalString(buyerDocument);
  const name = optionalString(buyerName);
  if (!doc || !name) {
    return res.status(400).json({ error: 'El número de identidad y nombre del comprador son obligatorios.' });
  }
  const method = paymentMethod || 'EFECTIVO';
  if (!VALID_PAYMENT_METHODS.includes(method)) {
    return res.status(400).json({ error: 'Método de pago inválido.' });
  }

  // Las cantidades deben ser enteros positivos: SQLite trunca los decimales al guardar
  // SaleItem.quantity, así que un 1.5 dejaría el total cobrado sin relación con lo
  // registrado. Además se agrupan las líneas repetidas del mismo producto, para que la
  // validación de stock se haga contra la cantidad total pedida y no línea por línea.
  const quantityByProduct = new Map();
  for (const item of items) {
    const productId = Number(item?.productId);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'El carrito contiene un producto inválido.' });
    }
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > MAX_ITEM_QUANTITY) {
      return res.status(400).json({ error: 'Cantidad inválida en el carrito.' });
    }
    quantityByProduct.set(productId, (quantityByProduct.get(productId) || 0) + quantity);
  }

  const result = await prisma.$transaction(async (tx) => {
    let total = 0;
    const preparedItems = [];
    const namesByProduct = new Map();

    for (const [productId, quantity] of quantityByProduct) {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product || !product.active) {
        throw Object.assign(new Error('Uno de los productos ya no está disponible.'), { status: 400 });
      }
      if (product.stock < quantity) {
        throw Object.assign(
          new Error(`Stock insuficiente para "${product.name}". Disponible: ${product.stock}.`),
          { status: 409 }
        );
      }
      total += product.price * quantity;
      namesByProduct.set(productId, product.name);
      preparedItems.push({ productId, quantity, unitPrice: product.price });
    }

    // El descuento de stock va ANTES de crear la venta y con la condición
    // `stock >= cantidad` dentro del propio UPDATE. La comprobación de arriba lee el
    // stock y lo descontaba después: dos ventas simultáneas de la última unidad
    // pasaban ambas la validación y dejaban el stock en negativo. Si `count` es 0,
    // otra venta se adelantó y esta se aborta con toda la transacción.
    for (const item of preparedItems) {
      const { count } = await tx.product.updateMany({
        where: { id: item.productId, active: true, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (count === 0) {
        throw Object.assign(
          new Error(
            `Stock insuficiente para "${namesByProduct.get(item.productId)}": otra venta simultánea agotó las unidades disponibles.`
          ),
          { status: 409 }
        );
      }
    }

    const client = await tx.client.findUnique({ where: { documentId: doc } });

    return tx.sale.create({
      data: {
        sellerId: req.user.id,
        clientId: client ? client.id : null,
        buyerDocument: doc,
        buyerName: name,
        buyerPhone: optionalString(buyerPhone),
        total,
        paymentMethod: method,
        items: { create: preparedItems },
      },
      include: { items: { include: { product: true } } },
    });
  });

  await audit(req.user.id, 'SALE_CREATED', `venta a ${doc} por ${result.total}`, true);

  res.status(201).json({
    sale: {
      ...result,
      seller: { id: req.user.id, firstName: req.user.firstName, lastName: req.user.lastName, role: req.user.role },
    },
  });
});

module.exports = router;
