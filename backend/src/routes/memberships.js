const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  audit,
  parseLocalDate,
  addMonths,
  sanitizeClient,
  membershipStatus: computeMembershipStatus,
  VALID_DURATIONS,
  VALID_PAYMENT_METHODS,
  MAX_MEMBERSHIP_MONTHS,
} = require('../utils');

const router = express.Router();

router.use(requireAuth, requireRole('ADMIN', 'CAJA'));

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function computeEndDate(start, durationType, months) {
  if (durationType === 'DAY_1') return addDays(start, 1);
  if (durationType === 'DAY_7') return addDays(start, 7);
  if (durationType === 'DAY_15') return addDays(start, 15);
  if (durationType === 'MONTH') return addMonths(start, Math.max(1, Number(months) || 1));
  throw Object.assign(new Error('Duración inválida'), { status: 400 });
}

// RF-004: tablero de clientes con estado de inscripción (gris/azul/rojo)
router.get('/board', async (req, res) => {
  const { document } = req.query;
  const where = document ? { documentId: { contains: String(document) } } : {};
  const clients = await prisma.client.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { memberships: { orderBy: { endDate: 'desc' }, take: 1 } },
  });

  const board = clients.map((c) => {
    const latest = c.memberships[0] || null;
    const { status, daysLeft } = computeMembershipStatus(latest);
    const { memberships, ...client } = c;
    return { ...sanitizeClient(client), membershipStatus: status, daysLeft, currentMembership: latest };
  });

  res.json({ clients: board });
});

// RF-004: historial de inscripciones de un cliente
router.get('/client/:clientId', async (req, res) => {
  const clientId = Number(req.params.clientId);
  const memberships = await prisma.membership.findMany({
    where: { clientId },
    orderBy: { createdAt: 'desc' },
    include: { services: { include: { service: true } }, soldBy: true },
  });
  res.json({
    memberships: memberships.map((m) => ({
      ...m,
      soldBy: { id: m.soldBy.id, firstName: m.soldBy.firstName, lastName: m.soldBy.lastName, role: m.soldBy.role },
    })),
  });
});

// RF-004: registrar mensualidad + servicios complementarios
router.post('/', async (req, res) => {
  const { clientId, durationType, months, startDate, serviceIds, paymentMethod } = req.body || {};

  if (!clientId || !durationType || !startDate) {
    return res.status(400).json({ error: 'Cliente, tipo de inscripción y fecha de inicio son obligatorios.' });
  }
  if (!VALID_DURATIONS.includes(durationType)) {
    return res.status(400).json({ error: 'Tipo de inscripción inválido.' });
  }
  if (durationType === 'MONTH') {
    const n = Number(months);
    if (!Number.isInteger(n) || n < 1) {
      return res.status(400).json({ error: 'Debe indicar el número de meses (entero mayor o igual a 1).' });
    }
    if (n > MAX_MEMBERSHIP_MONTHS) {
      return res.status(400).json({ error: `El número de meses no puede superar ${MAX_MEMBERSHIP_MONTHS}.` });
    }
  }
  const method = paymentMethod || 'EFECTIVO';
  if (!VALID_PAYMENT_METHODS.includes(method)) {
    return res.status(400).json({ error: 'Método de pago inválido.' });
  }
  // parseLocalDate devuelve null si la cadena no es una fecha real; sin esta guarda,
  // un "Invalid Date" llegaría hasta Prisma y produciría un 500 sin explicación.
  const start = parseLocalDate(startDate);
  if (!start) {
    return res.status(400).json({ error: 'La fecha de inicio no es válida (formato esperado: AAAA-MM-DD).' });
  }

  const clientIdNum = Number(clientId);
  if (!Number.isInteger(clientIdNum) || clientIdNum <= 0) {
    return res.status(400).json({ error: 'Cliente inválido.' });
  }
  const client = await prisma.client.findUnique({ where: { id: clientIdNum } });
  if (!client) return res.status(404).json({ error: 'Cliente no encontrado. Créelo primero en Registro de usuarios.' });

  const tariff = await prisma.inscriptionTariff.findUnique({ where: { duration: durationType } });
  if (!tariff) return res.status(400).json({ error: 'No hay tarifa configurada para esta duración. Configúrela en Crear tarifas.' });

  let basePrice = tariff.price;
  if (durationType === 'MONTH' && Number(months) > 1) {
    const extra = await prisma.extraMonthTariff.findFirst();
    const extraPrice = extra ? extra.price : 0;
    basePrice += extraPrice * (Number(months) - 1);
  }

  const ids = Array.isArray(serviceIds)
    ? [...new Set(serviceIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
    : [];
  const services = ids.length ? await prisma.service.findMany({ where: { id: { in: ids }, active: true } }) : [];
  const servicesTotal = services.reduce((sum, s) => sum + s.price, 0);

  const endDate = computeEndDate(start, durationType, months);
  const total = basePrice + servicesTotal;

  const membership = await prisma.membership.create({
    data: {
      clientId: client.id,
      soldById: req.user.id,
      durationType,
      months: durationType === 'MONTH' ? Number(months) : null,
      startDate: start,
      endDate,
      basePrice,
      servicesTotal,
      total,
      paymentMethod: method,
      services: {
        create: services.map((s) => ({ serviceId: s.id, price: s.price })),
      },
    },
    include: { services: { include: { service: true } }, client: true, soldBy: true },
  });

  await audit(req.user.id, 'MEMBERSHIP_CREATED', `cliente ${client.documentId} - ${durationType}`, true);

  res.status(201).json({
    membership: {
      ...membership,
      client: sanitizeClient(membership.client),
      soldBy: { id: req.user.id, firstName: req.user.firstName, lastName: req.user.lastName, role: req.user.role },
    },
  });
});

// Cancelar una inscripción: la elimina por completo (no solo la marca como vencida),
// porque mientras exista el registro de Membership la relación con el cliente impide
// eliminarlo desde "Registro de usuarios" (restricción de integridad referencial).
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const membership = await prisma.membership.findUnique({ where: { id } });
  if (!membership) return res.status(404).json({ error: 'Inscripción no encontrada.' });

  await prisma.$transaction([
    prisma.membershipService.deleteMany({ where: { membershipId: id } }),
    prisma.membership.delete({ where: { id } }),
  ]);

  await audit(req.user.id, 'MEMBERSHIP_CANCELLED', `inscripción id=${id}, cliente id=${membership.clientId}`, true);
  res.json({ ok: true });
});

module.exports = router;
