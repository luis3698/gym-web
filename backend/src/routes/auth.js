const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../db');
const { requireAuth, JWT_SECRET } = require('../middleware/auth');
const { sanitizeUser, sanitizeClient, audit } = require('../utils');

const router = express.Router();

const MAX_ATTEMPTS = 3;
const LOCK_MINUTES = 5;
const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: 'lax',
  // En desarrollo la app corre sobre http://localhost, donde `secure` impediría que el
  // navegador guardara la cookie; en producción (HTTPS) sí se exige.
  secure: process.env.NODE_ENV === 'production',
  maxAge: 1000 * 60 * 60 * 8, // 8 horas
};

// RF-001 + ampliación "rol Cliente": el personal (Administrador/Caja/Entrenador) inicia
// sesión con su nombre de usuario; los clientes con acceso al portal lo hacen con su
// correo electrónico. Es el mismo campo "Usuario" en el formulario de login.
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};

  // E2 - Campos incompletos
  if (!username || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña son obligatorios.' });
  }

  const staffUser = await prisma.user.findUnique({ where: { username } });

  let match = staffUser ? { kind: 'user', record: staffUser, model: prisma.user } : null;
  if (!match) {
    const client = await prisma.client.findUnique({ where: { email: username } });
    if (client && client.password) {
      match = { kind: 'client', record: client, model: prisma.client };
    }
  }

  if (!match) {
    await audit(null, 'LOGIN_FAILED', `cuenta inexistente: ${username}`, false);
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }

  const { kind, record, model } = match;

  // E3 - Cuenta bloqueada
  if (record.lockedUntil && new Date(record.lockedUntil) > new Date()) {
    const remainingMs = new Date(record.lockedUntil) - new Date();
    const remainingMin = Math.ceil(remainingMs / 60000);
    return res.status(423).json({
      error: `Cuenta bloqueada temporalmente por intentos fallidos. Intente de nuevo en ${remainingMin} minuto(s).`,
    });
  }

  const valid = await bcrypt.compare(password, record.password);

  if (!valid) {
    const attempts = record.failedAttempts + 1;
    const data = { failedAttempts: attempts };
    let lockedMsg = null;
    if (attempts >= MAX_ATTEMPTS) {
      data.failedAttempts = 0;
      data.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
      lockedMsg = `Ha superado el número de intentos permitidos. Cuenta bloqueada por ${LOCK_MINUTES} minutos.`;
    }
    await model.update({ where: { id: record.id }, data });
    if (kind === 'user') await audit(record.id, 'LOGIN_FAILED', 'contraseña incorrecta', false);
    return res.status(401).json({ error: lockedMsg || 'Usuario o contraseña incorrectos.' });
  }

  await model.update({ where: { id: record.id }, data: { failedAttempts: 0, lockedUntil: null } });

  const token = jwt.sign({ id: record.id, kind }, JWT_SECRET, { expiresIn: '8h' });
  res.cookie('token', token, COOKIE_OPTS);

  if (kind === 'user') {
    await audit(record.id, 'LOGIN_SUCCESS', null, true);
    const fresh = await prisma.user.findUnique({ where: { id: record.id } });
    return res.json({ user: { ...sanitizeUser(fresh), kind: 'user' } });
  }

  const freshClient = await prisma.client.findUnique({ where: { id: record.id } });
  res.json({ user: { ...sanitizeClient(freshClient), role: 'CLIENTE', kind: 'client' } });
});

router.post('/logout', requireAuth, async (req, res) => {
  if (req.user.kind === 'user') await audit(req.user.id, 'LOGOUT', null, true);
  // clearCookie solo borra la cookie si recibe los mismos atributos con los que se
  // creó (httpOnly/sameSite/secure); `maxAge` no aplica al borrarla.
  const { maxAge, ...clearOpts } = COOKIE_OPTS;
  res.clearCookie('token', clearOpts);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  const dto = req.user.kind === 'client' ? sanitizeClient(req.user) : sanitizeUser(req.user);
  res.json({ user: { ...dto, role: req.user.role, kind: req.user.kind } });
});

module.exports = router;
