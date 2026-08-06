const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, optionalString } = require('../utils');

const router = express.Router();

const STAFF_ROLES = ['ADMIN', 'CAJA', 'ENTRENADOR'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

router.use(requireAuth);

// Módulo "Cronograma de actividades": programación semanal recurrente, visible
// tanto para el personal (administración) como para los clientes (solo lectura).
router.get('/', async (req, res) => {
  const events = await prisma.scheduleEvent.findMany({
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  res.json({ events });
});

function validateEventBody(body) {
  const { title, category, dayOfWeek, startTime, endTime } = body || {};
  if (!optionalString(title) || !optionalString(category)) return 'El título y la categoría son obligatorios.';
  const day = Number(dayOfWeek);
  if (dayOfWeek === undefined || dayOfWeek === null || !Number.isInteger(day) || day < 0 || day > 6) {
    return 'Debe seleccionar un día de la semana válido.';
  }
  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
    return 'La hora de inicio y de fin deben tener formato HH:MM.';
  }
  if (startTime >= endTime) return 'La hora de inicio debe ser anterior a la hora de fin.';
  return null;
}

router.post('/', requireRole(...STAFF_ROLES), async (req, res) => {
  const error = validateEventBody(req.body);
  if (error) return res.status(400).json({ error });

  const { title, description, category, image, dayOfWeek, startTime, endTime } = req.body;
  const event = await prisma.scheduleEvent.create({
    data: {
      title: optionalString(title),
      description: optionalString(description),
      category: optionalString(category),
      image: image || null,
      dayOfWeek: Number(dayOfWeek),
      startTime,
      endTime,
      createdById: req.user.id,
    },
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  await audit(req.user.id, 'SCHEDULE_EVENT_CREATED', title, true);
  res.status(201).json({ event });
});

// Editar / reprogramar una actividad (mismo endpoint: reprogramar es solo cambiar
// día/hora, que ya están entre los campos editables).
router.put('/:id', requireRole(...STAFF_ROLES), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.scheduleEvent.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Actividad no encontrada.' });

  const error = validateEventBody(req.body);
  if (error) return res.status(400).json({ error });

  const { title, description, category, image, dayOfWeek, startTime, endTime } = req.body;
  const event = await prisma.scheduleEvent.update({
    where: { id },
    data: {
      title: optionalString(title),
      description: optionalString(description),
      category: optionalString(category),
      image: image === undefined ? existing.image : image || null,
      dayOfWeek: Number(dayOfWeek),
      startTime,
      endTime,
    },
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  await audit(req.user.id, 'SCHEDULE_EVENT_UPDATED', title, true);
  res.json({ event });
});

router.delete('/:id', requireRole(...STAFF_ROLES), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.scheduleEvent.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Actividad no encontrada.' });

  await prisma.scheduleEvent.delete({ where: { id } });
  await audit(req.user.id, 'SCHEDULE_EVENT_DELETED', existing.title, true);
  res.json({ ok: true });
});

module.exports = router;
