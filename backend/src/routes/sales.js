const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, VALID_PAYMENT_METHODS } = require('../utils');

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
  if (!buyerDocument || !buyerName) {
    return res.status(400).json({ error: 'El número de identidad y nombre del comprador son obligatorios.' });
  }
  const method = paymentMethod || 'EFECTIVO';
  if (!VALID_PAYMENT_METHODS.includes(method)) {
    return res.status(400).json({ error: 'Método de pago inválido.' });
  }

  const result = await prisma.$transaction(async (tx) => {
    let total = 0;
    const preparedItems = [];

    for (const item of items) {
      const productId = Number(item.productId);
      const quantity = Number(item.quantity);
      if (!productId || !quantity || quantity <= 0) {
        throw Object.assign(new Error('Cantidad inválida en el carrito.'), { status: 400 });
      }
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
      preparedItems.push({ productId, quantity, unitPrice: product.price });
    }

    const client = await tx.client.findUnique({ where: { documentId: String(buyerDocument) } });

    const sale = await tx.sale.create({
      data: {
        sellerId: req.user.id,
        clientId: client ? client.id : null,
        buyerDocument: String(buyerDocument),
        buyerName,
        buyerPhone: buyerPhone || null,
        total,
        paymentMethod: method,
        items: { create: preparedItems },
      },
      include: { items: { include: { product: true } } },
    });

    for (const item of preparedItems) {
      await tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
    }

    return sale;
  });

  await audit(req.user.id, 'SALE_CREATED', `venta a ${buyerDocument} por ${result.total}`, true);

  res.status(201).json({
    sale: {
      ...result,
      seller: { id: req.user.id, firstName: req.user.firstName, lastName: req.user.lastName, role: req.user.role },
    },
  });
});

module.exports = router;
