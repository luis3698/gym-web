const prisma = require('./db');

// El descriptor facial (biometría) y la contraseña nunca deben salir en respuestas
// normales de listado/detalle; solo se exponen a través de endpoints dedicados y
// autenticados (ver routes/face.js), reemplazados aquí por el booleano `hasFaceId`.
function sanitizeUser(user) {
  if (!user) return user;
  const { password, faceDescriptor, ...rest } = user;
  return { ...rest, hasFaceId: Boolean(faceDescriptor) };
}

function sanitizeClient(client) {
  if (!client) return client;
  const { password, faceDescriptor, ...rest } = client;
  return { ...rest, hasFaceId: Boolean(faceDescriptor), hasPortalAccess: Boolean(password) };
}

async function audit(userId, action, detail, success = true) {
  try {
    await prisma.auditLog.create({ data: { userId: userId || null, action, detail, success } });
  } catch (err) {
    console.error('audit log failed', err.message);
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email) {
  return EMAIL_RE.test(email);
}

// Política de contraseña (propuesto, sección 3.4): mínimo 8, mayúscula, minúscula, número, especial.
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function isStrongPassword(pw) {
  return typeof pw === 'string' && PASSWORD_RE.test(pw);
}

const VALID_ROLES = ['ADMIN', 'CAJA', 'ENTRENADOR'];
const VALID_DURATIONS = ['DAY_1', 'DAY_7', 'DAY_15', 'MONTH'];
const VALID_PAYMENT_METHODS = ['EFECTIVO', 'TARJETA', 'TRANSFERENCIA'];

// Los inputs de fecha llegan como "YYYY-MM-DD"; new Date(str) los interpreta en UTC y
// puede desplazar el día al convertir a horario local. Se parsean como fecha local.
function parseLocalDate(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return new Date(year, month - 1, day);
}

// Estado de vigencia de una inscripción (gris/azul/rojo en la UI). Compartido entre
// el tablero de Inscripción de gym y el panel de inicio del cliente.
function membershipStatus(membership) {
  if (!membership) return { status: 'none', daysLeft: null };
  const now = new Date();
  const end = new Date(membership.endDate);
  const diffMs = end - now;
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffMs <= 0) return { status: 'expired', daysLeft };
  return { status: 'active', daysLeft };
}

module.exports = {
  sanitizeUser,
  sanitizeClient,
  audit,
  isValidEmail,
  isStrongPassword,
  parseLocalDate,
  membershipStatus,
  VALID_ROLES,
  VALID_DURATIONS,
  VALID_PAYMENT_METHODS,
};
