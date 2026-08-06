const jwt = require('jsonwebtoken');
const prisma = require('../db');

const JWT_SECRET = process.env.JWT_SECRET;

// La sesión puede pertenecer a un usuario del sistema (User: Administrador/Caja/
// Entrenador) o a un cliente con acceso a su portal (Client, rol "Cliente"). El JWT
// guarda un discriminador `kind` para saber en qué tabla buscar; `req.user` queda
// normalizado con `role` ("CLIENTE" para los clientes, que no tienen esa columna) y
// `kind`, para que el resto del código (p. ej. requireRole) no necesite distinguir.
// `sessionExpired` marca los 401 que sí significan "la sesión ya no sirve, hay que
// volver a entrar". Otros endpoints usan 401 para una re-autenticación puntual que
// falla (contraseña de confirmación incorrecta al borrar un registro o al cambiar la
// contraseña propia): sin este discriminador el cliente cerraba la sesión del usuario
// por escribir mal su contraseña en un cuadro de confirmación. Ver frontend/src/api.js.
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ error: 'No autenticado.', sessionExpired: true });
    const payload = jwt.verify(token, JWT_SECRET);

    if (payload.kind === 'client') {
      const client = await prisma.client.findUnique({ where: { id: payload.id } });
      if (!client || !client.password) {
        return res.status(401).json({ error: 'No autenticado.', sessionExpired: true });
      }
      req.user = { ...client, role: 'CLIENTE', kind: 'client' };
    } else {
      const user = await prisma.user.findUnique({ where: { id: payload.id } });
      if (!user) return res.status(401).json({ error: 'No autenticado.', sessionExpired: true });
      req.user = { ...user, kind: 'user' };
    }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Sesión inválida o expirada.', sessionExpired: true });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tiene permisos para esta acción.' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, JWT_SECRET };
