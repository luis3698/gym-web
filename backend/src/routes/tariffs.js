const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, optionalString, VALID_DURATIONS } = require('../utils');

const router = express.Router();

// Las tarifas son información comercial interna: solo el personal las consulta (desde
// "Inscripción de gym" y "Crear tarifas"). El portal del cliente no las usa.
router.use(requireAuth, requireRole('ADMIN', 'CAJA', 'ENTRENADOR'));

// RF-002.5 / RF-004: consultar tarifas vigentes (todos los roles con acceso a inscripción)
router.get('/', async (req, res) => {
  const inscriptionTariffs = await prisma.inscriptionTariff.findMany();
  const extra = await prisma.extraMonthTariff.findFirst();
  const services = await prisma.service.findMany({ where: { active: true }, orderBy: { name: 'asc' } });
  res.json({
    inscriptionTariffs,
    extraMonthPrice: extra ? extra.price : 0,
    services,
  });
});

// RF-002.5: guardar tarifas de inscripción (solo administrador)
router.put('/inscription', requireRole('ADMIN'), async (req, res) => {
  const { tariffs, extraMonthPrice } = req.body || {};
  if (!tariffs || typeof tariffs !== 'object') {
    return res.status(400).json({ error: 'Debe enviar las tarifas de inscripción.' });
  }

  for (const duration of VALID_DURATIONS) {
    const price = Number(tariffs[duration]);
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: `El valor para ${duration} debe ser numérico y mayor a cero.` });
    }
  }
  const extra = Number(extraMonthPrice);
  if (!Number.isFinite(extra) || extra <= 0) {
    return res.status(400).json({ error: 'El valor por mes adicional debe ser numérico y mayor a cero.' });
  }

  // Las cinco escrituras van en una transacción: sueltas, un fallo a mitad dejaba unas
  // duraciones con la tarifa nueva y otras con la vieja, y el formulario mostraba error
  // sin que el usuario supiera qué quedó guardado.
  const existingExtra = await prisma.extraMonthTariff.findFirst();
  await prisma.$transaction([
    ...VALID_DURATIONS.map((duration) =>
      prisma.inscriptionTariff.upsert({
        where: { duration },
        update: { price: Number(tariffs[duration]) },
        create: { duration, price: Number(tariffs[duration]) },
      })
    ),
    existingExtra
      ? prisma.extraMonthTariff.update({ where: { id: existingExtra.id }, data: { price: extra } })
      : prisma.extraMonthTariff.create({ data: { price: extra } }),
  ]);

  await audit(req.user.id, 'TARIFFS_UPDATED', 'tarifas de inscripción actualizadas', true);
  res.json({ ok: true });
});

// RF-002.5: agregar servicio complementario (solo administrador)
router.post('/services', requireRole('ADMIN'), async (req, res) => {
  const { price } = req.body || {};
  const name = optionalString(req.body?.name);
  if (!name || !Number.isFinite(Number(price)) || Number(price) <= 0) {
    return res.status(400).json({ error: 'El servicio requiere nombre y un valor numérico mayor a cero.' });
  }
  const existing = await prisma.service.findUnique({ where: { name } });
  // Un servicio "eliminado" solo queda inactivo (active=false) para no romper el
  // histórico de inscripciones; si se vuelve a crear con el mismo nombre, se reactiva.
  if (existing) {
    if (existing.active) return res.status(409).json({ error: 'Ya existe un servicio con ese nombre.' });
    const revived = await prisma.service.update({
      where: { id: existing.id },
      data: { price: Number(price), active: true },
    });
    await audit(req.user.id, 'SERVICE_CREATED', name, true);
    return res.status(201).json({ service: revived });
  }

  const service = await prisma.service.create({ data: { name, price: Number(price) } });
  await audit(req.user.id, 'SERVICE_CREATED', name, true);
  res.status(201).json({ service });
});

// RF-002.5: editar servicio complementario (solo administrador)
router.put('/services/:id', requireRole('ADMIN'), async (req, res) => {
  const id = Number(req.params.id);
  const { price, active } = req.body || {};
  const service = await prisma.service.findUnique({ where: { id } });
  if (!service) return res.status(404).json({ error: 'Servicio no encontrado.' });

  if (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) <= 0)) {
    return res.status(400).json({ error: 'El valor debe ser numérico y mayor a cero.' });
  }
  // `name: ''` (campo vaciado en el formulario) dejaría el servicio sin nombre: se
  // rechaza en vez de guardarlo, para no romper el listado ni el recibo.
  const name = req.body?.name === undefined ? undefined : optionalString(req.body.name);
  if (name === null) {
    return res.status(400).json({ error: 'El nombre del servicio no puede quedar vacío.' });
  }

  const updated = await prisma.service.update({
    where: { id },
    data: {
      name: name ?? service.name,
      price: price !== undefined ? Number(price) : service.price,
      active: active !== undefined ? Boolean(active) : service.active,
    },
  });
  await audit(req.user.id, 'SERVICE_UPDATED', updated.name, true);
  res.json({ service: updated });
});

// RF-002.5: eliminar servicio complementario (solo administrador)
router.delete('/services/:id', requireRole('ADMIN'), async (req, res) => {
  const id = Number(req.params.id);
  const service = await prisma.service.findUnique({ where: { id } });
  if (!service) return res.status(404).json({ error: 'Servicio no encontrado.' });

  await prisma.service.update({ where: { id }, data: { active: false } });
  await audit(req.user.id, 'SERVICE_DELETED', service.name, true);
  res.json({ ok: true });
});

module.exports = router;
