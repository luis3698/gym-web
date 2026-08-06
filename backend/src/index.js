require('dotenv').config({ quiet: true });
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

// Sin JWT_SECRET, jwt.sign lanza un error genérico en el primer login ("secretOrPrivateKey
// must have a value") que no explica qué falta. Se verifica al arrancar, con un mensaje
// accionable, y se rechaza el valor de ejemplo para no firmar sesiones con una clave pública.
const PLACEHOLDER_SECRET = 'replace-with-a-long-random-secret';
if (!process.env.JWT_SECRET || process.env.JWT_SECRET === PLACEHOLDER_SECRET) {
  console.error(
    '\n[GymManager Pro] Falta configurar JWT_SECRET en backend/.env.\n' +
      'Genere una clave propia con:\n' +
      '  node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"\n' +
      'y péguela en la variable JWT_SECRET del archivo backend/.env.\n'
  );
  process.exit(1);
}

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const tariffRoutes = require('./routes/tariffs');
const clientRoutes = require('./routes/clients');
const membershipRoutes = require('./routes/memberships');
const productRoutes = require('./routes/products');
const saleRoutes = require('./routes/sales');
const dashboardRoutes = require('./routes/dashboard');
const auditLogRoutes = require('./routes/auditLogs');
const faceRoutes = require('./routes/face');
const attendanceRoutes = require('./routes/attendance');
const blogRoutes = require('./routes/blog');
const scheduleRoutes = require('./routes/schedule');
const clientHomeRoutes = require('./routes/clientHome');

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '15mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tariffs', tariffRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/memberships', membershipRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/face', faceRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/blog', blogRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/client-home', clientHomeRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Recurso no encontrado.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 'P2002') {
    const fields = err.meta?.target;
    const field = Array.isArray(fields) ? fields[0] : fields;
    const labels = { email: 'correo electrónico', documentId: 'número de identidad', username: 'nombre de usuario', name: 'nombre' };
    const label = labels[field];
    return res.status(409).json({
      error: label ? `Ya existe un registro con ese ${label}.` : 'Ya existe un registro con ese valor único.',
    });
  }
  if (err.code === 'P2003' || err.code === 'P2014') {
    return res.status(409).json({ error: 'No se puede eliminar: el registro tiene información relacionada.' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'El registro solicitado ya no existe.' });
  }
  // Solo los errores marcados explícitamente con un `status` llevan su mensaje al
  // cliente; los inesperados (500) se responden en genérico para no filtrar detalles
  // internos (rutas, SQL, nombres de columnas) en la respuesta HTTP.
  const status = err.status || 500;
  const message = status === 500 ? 'Error interno del servidor.' : err.message || 'Error interno del servidor.';
  res.status(status).json({ error: message });
});

const PORT = Number(process.env.PORT) || 4000;
const server = app.listen(PORT, () => {
  console.log(`GymManager Pro API escuchando en http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `\n[GymManager Pro] El puerto ${PORT} ya está en uso.\n` +
        'Cierre el proceso que lo ocupa o cambie PORT en backend/.env\n' +
        '(recuerde ajustar también el proxy de frontend/vite.config.js).\n'
    );
    process.exit(1);
  }
  throw err;
});
