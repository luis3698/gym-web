const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, sanitizeClient, isValidEmail, isStrongPassword, optionalString, optionalInt } = require('../utils');

const router = express.Router();

router.use(requireAuth);

function requireClientSession(req, res, next) {
  if (req.user.kind !== 'client') {
    return res.status(403).json({ error: 'No tiene permisos para esta acción.' });
  }
  next();
}

// face-api.js produce siempre un descriptor de 128 números finitos. Validar la forma
// evita guardar basura que luego rompería la comparación en la ventana de FaceID
// (euclideanDistance con longitudes distintas da resultados sin sentido).
const FACE_DESCRIPTOR_LENGTH = 128;

function isValidFaceDescriptor(descriptor) {
  return (
    Array.isArray(descriptor) &&
    descriptor.length === FACE_DESCRIPTOR_LENGTH &&
    descriptor.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

// --- Autoservicio del portal del cliente (deben registrarse antes de "/:id", si no
// Express interpretaría "me" como un id) ---

// Editar perfil propio (nombre, apellido, edad, género), desde "Editar perfil" en el
// menú superior del cliente.
router.put('/me', requireClientSession, async (req, res) => {
  const { firstName, lastName, age, sex } = req.body || {};
  if (!optionalString(firstName) || !optionalString(lastName)) {
    return res.status(400).json({ error: 'Nombre y apellido son obligatorios.' });
  }
  const parsedAge = optionalInt(age, { min: 0, max: 120 });
  if (parsedAge === undefined) {
    return res.status(400).json({ error: 'La edad debe ser un número entero entre 0 y 120.' });
  }
  const client = await prisma.client.update({
    where: { id: req.user.id },
    data: {
      firstName: optionalString(firstName),
      lastName: optionalString(lastName),
      age: parsedAge,
      sex: optionalString(sex),
    },
  });
  res.json({ client: sanitizeClient(client) });
});

// Cambiar contraseña propia: exige escribirla dos veces para validar que coincidan.
router.put('/me/password', requireClientSession, async (req, res) => {
  const { newPassword, newPasswordConfirm } = req.body || {};
  if (!newPassword || !newPasswordConfirm) {
    return res.status(400).json({ error: 'Debe escribir la nueva contraseña dos veces.' });
  }
  if (newPassword !== newPasswordConfirm) {
    return res.status(400).json({ error: 'Las contraseñas no coinciden.' });
  }
  if (!isStrongPassword(newPassword)) {
    return res.status(400).json({
      error: 'La contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.',
    });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  await prisma.client.update({ where: { id: req.user.id }, data: { password: hash } });
  res.json({ ok: true });
});

// --- Administración (Administrador/Caja) ---

// RF-003: listar/buscar/filtrar clientes.
// `document`: búsqueda original del módulo "Registro de usuarios".
// `search`: búsqueda combinada por nombre, apellido o documento, usada por
// "Administrar usuarios cliente" (sección 4 de la ampliación FaceID/Cliente).
router.get('/', requireRole('ADMIN', 'CAJA'), async (req, res) => {
  const { document, search, sex, minAge, maxAge } = req.query;
  const where = {};
  if (document) where.documentId = { contains: String(document) };
  if (search) {
    const term = String(search);
    where.OR = [
      { documentId: { contains: term } },
      { firstName: { contains: term } },
      { lastName: { contains: term } },
    ];
  }
  if (sex) where.sex = String(sex);
  if (minAge || maxAge) {
    where.age = {};
    if (minAge) where.age.gte = Number(minAge);
    if (maxAge) where.age.lte = Number(maxAge);
  }
  const clients = await prisma.client.findMany({ where, orderBy: { createdAt: 'desc' } });
  res.json({ clients: clients.map(sanitizeClient) });
});

router.get('/:id', requireRole('ADMIN', 'CAJA'), async (req, res) => {
  const client = await prisma.client.findUnique({ where: { id: Number(req.params.id) } });
  if (!client) return res.status(404).json({ error: 'Registro no encontrado.' });
  res.json({ client: sanitizeClient(client) });
});

// RF-003: nuevo registro de cliente. Ampliación: contraseña de portal (por defecto el
// documento de identidad) y FaceID obligatorio (el control de acceso al gimnasio depende
// de él; el personal, en cambio, no lo requiere).
router.post('/', requireRole('ADMIN', 'CAJA'), async (req, res) => {
  const {
    firstName,
    lastName,
    documentId,
    sex,
    age,
    phone,
    email,
    emergencyContactName,
    emergencyContactPhone,
    photo,
    password,
    faceDescriptor,
  } = req.body || {};

  const name = optionalString(firstName);
  const surname = optionalString(lastName);
  const doc = optionalString(documentId);
  const mail = optionalString(email);

  if (!name || !surname || !doc) {
    return res.status(400).json({ error: 'Nombre, apellido y número de identidad son obligatorios.' });
  }
  if (mail && !isValidEmail(mail)) {
    return res.status(400).json({ error: 'El correo electrónico no tiene un formato válido.' });
  }
  const parsedAge = optionalInt(age, { min: 0, max: 120 });
  if (parsedAge === undefined) {
    return res.status(400).json({ error: 'La edad debe ser un número entero entre 0 y 120.' });
  }
  if (!isValidFaceDescriptor(faceDescriptor)) {
    return res.status(400).json({ error: 'El registro de FaceID es obligatorio para los clientes.' });
  }

  const dup = await prisma.client.findUnique({ where: { documentId: doc } });
  if (dup) return res.status(409).json({ error: 'Ya existe un cliente con ese número de identidad.' });
  if (mail) {
    const dupMail = await prisma.client.findUnique({ where: { email: mail } });
    if (dupMail) return res.status(409).json({ error: 'Ya existe un cliente con ese correo electrónico.' });
  }

  // Acceso al portal del cliente (rol Cliente): la contraseña por defecto es el
  // documento de identidad; el personal puede escribir una distinta en el formulario.
  const portalPassword = optionalString(password) || doc;
  const hash = await bcrypt.hash(String(portalPassword), 10);

  const client = await prisma.client.create({
    data: {
      firstName: name,
      lastName: surname,
      documentId: doc,
      sex: optionalString(sex),
      age: parsedAge,
      phone: optionalString(phone),
      email: mail,
      emergencyContactName: optionalString(emergencyContactName),
      emergencyContactPhone: optionalString(emergencyContactPhone),
      photo: photo || null,
      password: hash,
      faceDescriptor: JSON.stringify(faceDescriptor),
      faceEnrolledAt: new Date(),
    },
  });
  await audit(req.user.id, 'CLIENT_CREATED', doc, true);
  res.status(201).json({ client: sanitizeClient(client) });
});

// RF-003: editar registro de cliente
router.put('/:id', requireRole('ADMIN', 'CAJA'), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.client.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Registro no encontrado.' });

  const { firstName, lastName, documentId, sex, age, phone, email, emergencyContactName, emergencyContactPhone, photo } =
    req.body || {};

  const name = optionalString(firstName);
  const surname = optionalString(lastName);
  const doc = optionalString(documentId);
  const mail = optionalString(email);

  if (!name || !surname || !doc) {
    return res.status(400).json({ error: 'Nombre, apellido y número de identidad son obligatorios.' });
  }
  if (mail && !isValidEmail(mail)) {
    return res.status(400).json({ error: 'El correo electrónico no tiene un formato válido.' });
  }
  const parsedAge = optionalInt(age, { min: 0, max: 120 });
  if (parsedAge === undefined) {
    return res.status(400).json({ error: 'La edad debe ser un número entero entre 0 y 120.' });
  }

  const dup = await prisma.client.findFirst({ where: { documentId: doc, NOT: { id } } });
  if (dup) return res.status(409).json({ error: 'Ya existe otro cliente con ese número de identidad.' });
  if (mail) {
    const dupMail = await prisma.client.findFirst({ where: { email: mail, NOT: { id } } });
    if (dupMail) return res.status(409).json({ error: 'Ya existe otro cliente con ese correo electrónico.' });
  }

  const client = await prisma.client.update({
    where: { id },
    data: {
      firstName: name,
      lastName: surname,
      documentId: doc,
      sex: optionalString(sex),
      age: parsedAge,
      phone: optionalString(phone),
      email: mail,
      emergencyContactName: optionalString(emergencyContactName),
      emergencyContactPhone: optionalString(emergencyContactPhone),
      photo: photo || null,
    },
  });
  await audit(req.user.id, 'CLIENT_UPDATED', doc, true);
  res.json({ client: sanitizeClient(client) });
});

// Ampliación FaceID: reemplazar el descriptor facial de un cliente ya existente
// ("Actualizar FaceID" en Administrar usuarios cliente), sin tocar el resto de sus datos.
router.put('/:id/face', requireRole('ADMIN', 'CAJA'), async (req, res) => {
  const id = Number(req.params.id);
  const { faceDescriptor } = req.body || {};
  if (!isValidFaceDescriptor(faceDescriptor)) {
    return res.status(400).json({ error: 'No se recibió un descriptor facial válido.' });
  }
  const existing = await prisma.client.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Registro no encontrado.' });

  const client = await prisma.client.update({
    where: { id },
    data: { faceDescriptor: JSON.stringify(faceDescriptor), faceEnrolledAt: new Date() },
  });
  await audit(req.user.id, 'CLIENT_FACEID_UPDATED', existing.documentId, true);
  res.json({ client: sanitizeClient(client) });
});

// RF-003: eliminar registro, requiere la contraseña del usuario autenticado
router.delete('/:id', requireRole('ADMIN', 'CAJA'), async (req, res) => {
  const id = Number(req.params.id);
  const { password } = req.body || {};
  if (!password) return res.status(400).json({ error: 'Debe ingresar su contraseña para confirmar.' });

  const valid = await bcrypt.compare(password, req.user.password);
  if (!valid) {
    await audit(req.user.id, 'CLIENT_DELETE_FAILED', `intento de eliminar id=${id}`, false);
    return res.status(401).json({ error: 'Contraseña incorrecta.' });
  }

  const existing = await prisma.client.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Registro no encontrado.' });

  // El historial de asistencia (check-ins por FaceID) no tiene valor por sí solo ni una
  // acción de "cancelar" propia como las inscripciones, así que se limpia junto con el
  // cliente. Las inscripciones y ventas SÍ siguen bloqueando el borrado a propósito
  // (representan pagos reales) y deben cancelarse/resolverse explícitamente antes.
  await prisma.$transaction([
    prisma.attendance.deleteMany({ where: { clientId: id } }),
    prisma.client.delete({ where: { id } }),
  ]);
  await audit(req.user.id, 'CLIENT_DELETED', existing.documentId, true);
  res.json({ ok: true });
});

module.exports = router;
