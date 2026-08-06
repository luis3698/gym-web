const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  sanitizeUser,
  audit,
  isValidEmail,
  isStrongPassword,
  optionalString,
  optionalInt,
  VALID_ROLES,
} = require('../utils');

const router = express.Router();

// Todo este router opera sobre la tabla User (personal del sistema). Una sesión de
// cliente (kind='client') nunca debe llegar aquí: su id podría coincidir por
// casualidad con el de un User y corromper datos de otra persona.
function requireStaffSession(req, res, next) {
  if (req.user.kind !== 'user') {
    return res.status(403).json({ error: 'No tiene permisos para esta acción.' });
  }
  next();
}

// Mismo criterio que en routes/clients.js: face-api.js siempre entrega 128 números.
const FACE_DESCRIPTOR_LENGTH = 128;

function isValidFaceDescriptor(descriptor) {
  return (
    Array.isArray(descriptor) &&
    descriptor.length === FACE_DESCRIPTOR_LENGTH &&
    descriptor.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

router.use(requireAuth, requireStaffSession);

// RF-002.1: editar datos de perfil propio
router.put('/me', async (req, res) => {
  const { firstName, lastName, documentId, sex, age, phone, email, bloodType, photo } = req.body || {};

  const name = optionalString(firstName);
  const surname = optionalString(lastName);
  const doc = optionalString(documentId);
  const mail = optionalString(email);

  if (!name || !surname || !doc || !mail) {
    return res.status(400).json({ error: 'Nombre, apellido, documento y correo son obligatorios.' });
  }
  if (!isValidEmail(mail)) {
    return res.status(400).json({ error: 'El correo electrónico no tiene un formato válido.' });
  }
  const parsedAge = optionalInt(age, { min: 0, max: 120 });
  if (parsedAge === undefined) {
    return res.status(400).json({ error: 'La edad debe ser un número entero entre 0 y 120.' });
  }

  const dupEmail = await prisma.user.findFirst({ where: { email: mail, NOT: { id: req.user.id } } });
  if (dupEmail) return res.status(409).json({ error: 'El correo ya está en uso por otro usuario.' });
  const dupDoc = await prisma.user.findFirst({ where: { documentId: doc, NOT: { id: req.user.id } } });
  if (dupDoc) return res.status(409).json({ error: 'El documento ya está en uso por otro usuario.' });

  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      firstName: name,
      lastName: surname,
      documentId: doc,
      sex: optionalString(sex),
      age: parsedAge,
      phone: optionalString(phone),
      email: mail,
      bloodType: optionalString(bloodType),
      photo: photo || null,
    },
  });
  await audit(req.user.id, 'PROFILE_UPDATED', null, true);
  res.json({ user: sanitizeUser(updated) });
});

// RF-002.2: cambiar contraseña propia
router.put('/me/password', async (req, res) => {
  const { currentPassword, currentPasswordConfirm, newPassword, newPasswordConfirm } = req.body || {};
  if (!currentPassword || !currentPasswordConfirm || !newPassword || !newPasswordConfirm) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
  }
  if (currentPassword !== currentPasswordConfirm) {
    return res.status(400).json({ error: 'La contraseña actual no coincide en ambos campos.' });
  }
  if (newPassword !== newPasswordConfirm) {
    return res.status(400).json({ error: 'La nueva contraseña no coincide en ambos campos.' });
  }
  const valid = await bcrypt.compare(currentPassword, req.user.password);
  if (!valid) return res.status(401).json({ error: 'La contraseña actual es incorrecta.' });

  if (!isStrongPassword(newPassword)) {
    return res.status(400).json({
      error: 'La nueva contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.',
    });
  }
  const sameAsOld = await bcrypt.compare(newPassword, req.user.password);
  if (sameAsOld) return res.status(400).json({ error: 'No puede reutilizar la contraseña actual.' });

  const hash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: req.user.id }, data: { password: hash } });
  await audit(req.user.id, 'PASSWORD_CHANGED', null, true);
  res.json({ ok: true });
});

// RF-002.3: crear nuevo usuario (solo administrador)
router.post('/', requireRole('ADMIN'), async (req, res) => {
  const {
    username,
    password,
    role,
    firstName,
    lastName,
    documentId,
    sex,
    age,
    phone,
    email,
    bloodType,
    photo,
    faceDescriptor,
  } = req.body || {};

  const login = optionalString(username);
  const name = optionalString(firstName);
  const surname = optionalString(lastName);
  const doc = optionalString(documentId);
  const mail = optionalString(email);

  if (!login || !password || !role || !name || !surname || !doc || !mail) {
    return res.status(400).json({ error: 'Nombre, apellido, documento, rol, usuario y contraseña son obligatorios.' });
  }
  if (!VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: 'Rol inválido.' });
  }
  if (!isValidEmail(mail)) {
    return res.status(400).json({ error: 'El correo electrónico no tiene un formato válido.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({
      error: 'La contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.',
    });
  }
  const parsedAge = optionalInt(age, { min: 0, max: 120 });
  if (parsedAge === undefined) {
    return res.status(400).json({ error: 'La edad debe ser un número entero entre 0 y 120.' });
  }
  // FaceID es opcional para el personal, pero si se envía debe tener la forma correcta.
  if (faceDescriptor !== undefined && faceDescriptor !== null && !isValidFaceDescriptor(faceDescriptor)) {
    return res.status(400).json({ error: 'No se recibió un descriptor facial válido.' });
  }

  const dupUsername = await prisma.user.findUnique({ where: { username: login } });
  if (dupUsername) return res.status(409).json({ error: 'El nombre de usuario ya existe.' });
  const dupEmail = await prisma.user.findUnique({ where: { email: mail } });
  if (dupEmail) return res.status(409).json({ error: 'El correo ya está en uso.' });
  const dupDoc = await prisma.user.findUnique({ where: { documentId: doc } });
  if (dupDoc) return res.status(409).json({ error: 'El documento ya está en uso.' });

  const hasFace = isValidFaceDescriptor(faceDescriptor);
  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      username: login,
      password: hash,
      role,
      firstName: name,
      lastName: surname,
      documentId: doc,
      sex: optionalString(sex),
      age: parsedAge,
      phone: optionalString(phone),
      email: mail,
      bloodType: optionalString(bloodType),
      photo: photo || null,
      faceDescriptor: hasFace ? JSON.stringify(faceDescriptor) : null,
      faceEnrolledAt: hasFace ? new Date() : null,
    },
  });
  await audit(req.user.id, 'USER_CREATED', `usuario creado: ${login}`, true);
  res.status(201).json({ user: sanitizeUser(user) });
});

// RF-002.4: listar usuarios (solo administrador)
router.get('/', requireRole('ADMIN'), async (req, res) => {
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ users: users.map(sanitizeUser) });
});

router.get('/:id', requireRole('ADMIN'), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: Number(req.params.id) } });
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.json({ user: sanitizeUser(user) });
});

// RF-002.4: editar usuario (solo administrador)
router.put('/:id', requireRole('ADMIN'), async (req, res) => {
  const id = Number(req.params.id);
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });

  const { role, firstName, lastName, documentId, sex, age, phone, email, bloodType, photo } = req.body || {};

  const name = optionalString(firstName);
  const surname = optionalString(lastName);
  const doc = optionalString(documentId);
  const mail = optionalString(email);

  if (!name || !surname || !doc || !mail) {
    return res.status(400).json({ error: 'Nombre, apellido, documento y correo son obligatorios.' });
  }
  if (!isValidEmail(mail)) {
    return res.status(400).json({ error: 'El correo electrónico no tiene un formato válido.' });
  }
  if (role && !VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: 'Rol inválido.' });
  }
  const parsedAge = optionalInt(age, { min: 0, max: 120 });
  if (parsedAge === undefined) {
    return res.status(400).json({ error: 'La edad debe ser un número entero entre 0 y 120.' });
  }
  // El sistema quedaría sin administradores si el último ADMIN se degrada a otro rol.
  if (role && role !== 'ADMIN' && target.role === 'ADMIN') {
    const admins = await prisma.user.count({ where: { role: 'ADMIN' } });
    if (admins <= 1) {
      return res.status(400).json({ error: 'No puede cambiar el rol del último administrador del sistema.' });
    }
  }

  const dupEmail = await prisma.user.findFirst({ where: { email: mail, NOT: { id } } });
  if (dupEmail) return res.status(409).json({ error: 'El correo ya está en uso por otro usuario.' });
  const dupDoc = await prisma.user.findFirst({ where: { documentId: doc, NOT: { id } } });
  if (dupDoc) return res.status(409).json({ error: 'El documento ya está en uso por otro usuario.' });

  const updated = await prisma.user.update({
    where: { id },
    data: {
      role: role || target.role,
      firstName: name,
      lastName: surname,
      documentId: doc,
      sex: optionalString(sex),
      age: parsedAge,
      phone: optionalString(phone),
      email: mail,
      bloodType: optionalString(bloodType),
      photo: photo || null,
    },
  });
  await audit(req.user.id, 'USER_UPDATED', `usuario editado: ${updated.username}`, true);
  res.json({ user: sanitizeUser(updated) });
});

// RF-002.4: eliminar usuario, requiere contraseña del admin activo
router.delete('/:id', requireRole('ADMIN'), async (req, res) => {
  const id = Number(req.params.id);

  if (id === req.user.id) {
    return res.status(400).json({ error: 'No puede eliminar su propio usuario mientras tiene la sesión activa.' });
  }

  const { password } = req.body || {};
  if (!password) return res.status(400).json({ error: 'Debe ingresar su contraseña para confirmar.' });

  const valid = await bcrypt.compare(password, req.user.password);
  if (!valid) {
    await audit(req.user.id, 'USER_DELETE_FAILED', `intento de eliminar id=${id}`, false);
    return res.status(401).json({ error: 'Contraseña de administrador incorrecta.' });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return res.status(404).json({ error: 'Usuario no encontrado.' });

  // Sin administradores no se podrían volver a crear usuarios, editar tarifas ni
  // consultar la auditoría: el sistema quedaría bloqueado sin forma de recuperarse.
  if (target.role === 'ADMIN') {
    const admins = await prisma.user.count({ where: { role: 'ADMIN' } });
    if (admins <= 1) {
      return res.status(400).json({ error: 'No puede eliminar al último administrador del sistema.' });
    }
  }

  await prisma.user.delete({ where: { id } });
  await audit(req.user.id, 'USER_DELETED', `usuario eliminado: ${target.username}`, true);
  res.json({ ok: true });
});

module.exports = router;
