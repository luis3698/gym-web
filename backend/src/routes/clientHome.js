const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sanitizeClient, membershipStatus } = require('../utils');
const { getAttendanceSummary } = require('../attendance');

const router = express.Router();

router.use(requireAuth);

// Panel de inicio personalizado del cliente: sus datos, estado de inscripción y
// resumen de asistencia/racha (gráfico estilo GitHub).
router.get('/me', async (req, res) => {
  if (req.user.kind !== 'client') {
    return res.status(403).json({ error: 'Este panel solo está disponible para cuentas de cliente.' });
  }

  const [latestMembership, salesCount, { dates, streak }] = await Promise.all([
    prisma.membership.findFirst({ where: { clientId: req.user.id }, orderBy: { endDate: 'desc' } }),
    prisma.sale.count({ where: { clientId: req.user.id } }),
    getAttendanceSummary(req.user.id, 12),
  ]);

  const { status, daysLeft } = membershipStatus(latestMembership);

  res.json({
    profile: sanitizeClient(req.user),
    membership: { status, daysLeft, current: latestMembership },
    purchasesCount: salesCount,
    attendance: { dates, streak },
  });
});

module.exports = router;
