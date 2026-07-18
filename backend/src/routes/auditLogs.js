const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { parseLocalDate, VALID_ROLES } = require('../utils');

const router = express.Router();

// Registro de actividad / historial de acciones: solo administrador.
router.use(requireAuth, requireRole('ADMIN'));

// Consulta con filtros por rol, usuario y rango de fechas.
router.get('/', async (req, res) => {
  const { role, userId, from, to } = req.query;
  const limit = Math.min(Number(req.query.limit) || 300, 1000);

  if (role && !VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: 'Rol inválido.' });
  }

  const where = {};
  if (userId) where.userId = Number(userId);
  if (role) where.user = { role };
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = parseLocalDate(from);
    if (to) {
      const end = parseLocalDate(to);
      end.setDate(end.getDate() + 1);
      where.createdAt.lt = end;
    }
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { user: { select: { id: true, firstName: true, lastName: true, username: true, role: true } } },
  });

  res.json({ logs });
});

module.exports = router;
