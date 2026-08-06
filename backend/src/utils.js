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
// Tope defensivo para inscripciones "por mes": evita fechas de vencimiento absurdas
// (o inválidas, si el número desborda el rango de Date) enviadas desde la API.
const MAX_MEMBERSHIP_MONTHS = 60;

// Los formularios envían cadenas vacías para los campos opcionales que el usuario deja
// en blanco. Guardarlas tal cual rompe los índices únicos que admiten NULL (p. ej.
// Client.email): dos clientes sin correo chocarían entre sí con "" != NULL. Se
// normalizan a null y se recortan los espacios sobrantes.
function optionalString(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

// Enteros opcionales (edad, stock…): Number('abc') es NaN y Prisma lo rechaza con un
// error interno poco claro, así que se valida aquí y se devuelve undefined si no sirve.
function optionalInt(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < min || n > max) return undefined;
  return n;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Los inputs de fecha llegan como "YYYY-MM-DD"; new Date(str) los interpreta en UTC y
// puede desplazar el día al convertir a horario local. Se parsean como fecha local.
// Devuelve null si la cadena no es una fecha válida (evita "Invalid Date" en la base).
function parseLocalDate(dateStr) {
  const str = String(dateStr ?? '');
  if (!DATE_RE.test(str)) return null;
  const [year, month, day] = str.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime()) || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

// Date.setMonth desborda al mes siguiente cuando el día de origen no existe en el mes
// destino: el 31 de enero + 1 mes daba el 3 de marzo, es decir 31 días de vigencia
// cobrados como uno solo. Se recorta al último día del mes destino, que es lo que se
// espera de una inscripción "por mes". Compartido con el cálculo de la ventana de
// asistencia (attendance.js), que tenía el mismo desfase.
function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  // Posicionarse en el día 1 antes de mover el mes evita el desbordamiento intermedio.
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDayOfTargetMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDayOfTargetMonth));
  return d;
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
  optionalString,
  optionalInt,
  parseLocalDate,
  addMonths,
  membershipStatus,
  VALID_ROLES,
  VALID_DURATIONS,
  VALID_PAYMENT_METHODS,
  MAX_MEMBERSHIP_MONTHS,
};
