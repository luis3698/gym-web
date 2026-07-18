const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { getAttendanceSummary } = require('../attendance');

const router = express.Router();

router.use(requireAuth);

// Panel de inicio del cliente: historial de asistencia (para el gráfico estilo
// GitHub) y racha actual. Solo aplica a cuentas con rol Cliente.
router.get('/me', async (req, res) => {
  if (req.user.kind !== 'client') {
    return res.status(403).json({ error: 'Esta información solo está disponible para cuentas de cliente.' });
  }
  const summary = await getAttendanceSummary(req.user.id, 12);
  res.json(summary);
});

module.exports = router;
