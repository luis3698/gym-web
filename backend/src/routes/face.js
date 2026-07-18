const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit } = require('../utils');
const { recordAttendanceIfNeeded, getAttendanceSummary } = require('../attendance');

const router = express.Router();

// La ventana de reconocimiento (popup) se abre siempre bajo la sesión de un miembro
// del personal, por eso todos estos endpoints exigen rol de staff.
router.use(requireAuth, requireRole('ADMIN', 'CAJA', 'ENTRENADOR'));

// Descriptores faciales de todo el personal y clientes enrolados, para que la
// ventana de reconocimiento compare la cámara en vivo contra ellos.
router.get('/descriptors', async (req, res) => {
  const [users, clients] = await Promise.all([
    prisma.user.findMany({
      where: { faceDescriptor: { not: null } },
      select: { id: true, firstName: true, lastName: true, role: true, photo: true, faceDescriptor: true },
    }),
    prisma.client.findMany({
      where: { faceDescriptor: { not: null } },
      select: { id: true, firstName: true, lastName: true, photo: true, faceDescriptor: true },
    }),
  ]);

  const entries = [
    ...users.map((u) => ({
      kind: 'user',
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      role: u.role,
      photo: u.photo,
      descriptor: JSON.parse(u.faceDescriptor),
    })),
    ...clients.map((c) => ({
      kind: 'client',
      id: c.id,
      firstName: c.firstName,
      lastName: c.lastName,
      role: 'CLIENTE',
      photo: c.photo,
      descriptor: JSON.parse(c.faceDescriptor),
    })),
  ];

  res.json({ entries });
});

// La ventana de reconocimiento ya determinó (comparando descriptores en el navegador)
// quién es la persona frente a la cámara; este endpoint confirma la identificación del
// lado del servidor, registra la asistencia/racha si es un cliente, y deja auditoría.
router.post('/checkin', async (req, res) => {
  const { kind, id } = req.body || {};
  if (!['user', 'client'].includes(kind) || !id) {
    return res.status(400).json({ error: 'Identificación inválida.' });
  }

  if (kind === 'client') {
    const client = await prisma.client.findUnique({ where: { id: Number(id) } });
    if (!client) return res.status(404).json({ error: 'Cliente no encontrado.' });

    const { created } = await recordAttendanceIfNeeded(client.id);
    const { streak } = await getAttendanceSummary(client.id);

    res.json({
      matched: {
        kind: 'client',
        id: client.id,
        firstName: client.firstName,
        lastName: client.lastName,
        photo: client.photo,
        role: 'CLIENTE',
      },
      attendance: { newToday: created, streak },
    });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: Number(id) } });
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

  await audit(user.id, 'FACE_RECOGNIZED', 'ingreso validado por FaceID', true);
  res.json({
    matched: { kind: 'user', id: user.id, firstName: user.firstName, lastName: user.lastName, photo: user.photo, role: user.role },
  });
});

module.exports = router;
