const jwt = require('jsonwebtoken');
const prisma = require('../db');

const JWT_SECRET = process.env.JWT_SECRET;

// La sesión puede pertenecer a un usuario del sistema (User: Administrador/Caja/
// Entrenador) o a un cliente con acceso a su portal (Client, rol "Cliente"). El JWT
// guarda un discriminador `kind` para saber en qué tabla buscar; `req.user` queda
// normalizado con `role` ("CLIENTE" para los clientes, que no tienen esa columna) y
// `kind`, para que el resto del código (p. ej. requireRole) no necesite distinguir.
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ error: 'No autenticado.' });
    const payload = jwt.verify(token, JWT_SECRET);

    if (payload.kind === 'client') {
      const client = await prisma.client.findUnique({ where: { id: payload.id } });
      if (!client || !client.password) return res.status(401).json({ error: 'No autenticado.' });
      req.user = { ...client, role: 'CLIENTE', kind: 'client' };
    } else {
      const user = await prisma.user.findUnique({ where: { id: payload.id } });
      if (!user) return res.status(401).json({ error: 'No autenticado.' });
      req.user = { ...user, kind: 'user' };
    }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Sesión inválida o expirada.' });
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
