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
  if (userId) {
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Usuario inválido.' });
    }
    where.userId = id;
  }
  if (role) where.user = { role };
  if (from || to) {
    where.createdAt = {};
    if (from) {
      const start = parseLocalDate(from);
      if (!start) return res.status(400).json({ error: 'La fecha "desde" no es válida.' });
      where.createdAt.gte = start;
    }
    if (to) {
      const end = parseLocalDate(to);
      if (!end) return res.status(400).json({ error: 'La fecha "hasta" no es válida.' });
      // El filtro es inclusivo: se toma hasta la medianoche del día siguiente.
      end.setDate(end.getDate() + 1);
      where.createdAt.lt = end;
    }
    if (where.createdAt.gte && where.createdAt.lt && where.createdAt.gte >= where.createdAt.lt) {
      return res.status(400).json({ error: 'La fecha "desde" debe ser anterior o igual a la fecha "hasta".' });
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
