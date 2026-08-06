const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, optionalString, optionalInt } = require('../utils');

const router = express.Router();

const MAX_STOCK = 1000000;

router.use(requireAuth, requireRole('ADMIN', 'CAJA'));

// RF-005 (propuesto): catálogo de productos
router.get('/', async (req, res) => {
  const products = await prisma.product.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
  res.json({ products });
});

// RF-005 (propuesto): crear producto — solo administrador
router.post('/', requireRole('ADMIN'), async (req, res) => {
  const { price, stock, category, image } = req.body || {};
  const name = optionalString(req.body?.name);
  if (!name || !Number.isFinite(Number(price)) || Number(price) <= 0) {
    return res.status(400).json({ error: 'El producto requiere nombre y un precio numérico mayor a cero.' });
  }
  const parsedStock = optionalInt(stock, { min: 0, max: MAX_STOCK });
  if (parsedStock === undefined) {
    return res.status(400).json({ error: 'El stock debe ser un número entero mayor o igual a cero.' });
  }
  const product = await prisma.product.create({
    data: {
      name,
      price: Number(price),
      stock: parsedStock ?? 0,
      category: optionalString(category),
      image: image || null,
    },
  });
  await audit(req.user.id, 'PRODUCT_CREATED', name, true);
  res.status(201).json({ product });
});

// RF-005 (propuesto): editar producto — solo administrador
router.put('/:id', requireRole('ADMIN'), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Producto no encontrado.' });

  const { price, stock, category, image } = req.body || {};
  if (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) <= 0)) {
    return res.status(400).json({ error: 'El precio debe ser numérico y mayor a cero.' });
  }
  const name = req.body?.name === undefined ? undefined : optionalString(req.body.name);
  if (name === null) {
    return res.status(400).json({ error: 'El nombre del producto no puede quedar vacío.' });
  }
  let parsedStock;
  if (stock !== undefined) {
    parsedStock = optionalInt(stock, { min: 0, max: MAX_STOCK });
    // Un stock negativo permitiría "vender" unidades inexistentes en el siguiente pedido.
    if (parsedStock === undefined || parsedStock === null) {
      return res.status(400).json({ error: 'El stock debe ser un número entero mayor o igual a cero.' });
    }
  }
  const product = await prisma.product.update({
    where: { id },
    data: {
      name: name ?? existing.name,
      price: price !== undefined ? Number(price) : existing.price,
      stock: parsedStock !== undefined ? parsedStock : existing.stock,
      category: category === undefined ? existing.category : optionalString(category),
      image: image === undefined ? existing.image : image || null,
    },
  });
  await audit(req.user.id, 'PRODUCT_UPDATED', product.name, true);
  res.json({ product });
});

// RF-005 (propuesto): eliminar producto — solo administrador
router.delete('/:id', requireRole('ADMIN'), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Producto no encontrado.' });

  await prisma.product.update({ where: { id }, data: { active: false } });
  await audit(req.user.id, 'PRODUCT_DELETED', existing.name, true);
  res.json({ ok: true });
});

module.exports = router;
