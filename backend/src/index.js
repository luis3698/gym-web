require('dotenv').config({ quiet: true });
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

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
    return res.status(409).json({ error: 'Ya existe un registro con ese valor único.' });
  }
  if (err.code === 'P2003' || err.code === 'P2014') {
    return res.status(409).json({ error: 'No se puede eliminar: el registro tiene información relacionada.' });
  }
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Error interno del servidor.' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`GymManager Pro API escuchando en http://localhost:${PORT}`);
});
