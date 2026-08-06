const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Panel de administración: solo personal. El cliente tiene su propio panel en
// /api/client-home.
router.use(requireAuth, requireRole('ADMIN', 'CAJA', 'ENTRENADOR'));

function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function last12Months() {
  const months = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: monthKey(d), label: d.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' }) });
  }
  return months;
}

// RF-002: indicadores y gráficas del panel de inicio
router.get('/', async (req, res) => {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const [
    activeClients,
    activeMembershipsCount,
    expiringSoonCount,
    todaySales,
    todayMemberships,
    clientsLast12mo,
    membershipsLast12mo,
    salesLast12mo,
  ] =
    await Promise.all([
      // "Usuarios activos" = clientes distintos con al menos una inscripción vigente;
      // "Inscripciones vigentes" = número de inscripciones. Antes ambos KPI mostraban
      // el mismo valor porque los dos salían del groupBy por clientId.
      prisma.membership.groupBy({ by: ['clientId'], where: { endDate: { gte: now } } }),
      prisma.membership.count({ where: { endDate: { gte: now } } }),
      prisma.membership.count({ where: { endDate: { gte: now, lte: in7Days } } }),
      prisma.sale.aggregate({ _sum: { total: true }, where: { createdAt: { gte: startOfDay, lt: endOfDay } } }),
      prisma.membership.aggregate({ _sum: { total: true }, where: { createdAt: { gte: startOfDay, lt: endOfDay } } }),
      prisma.client.findMany({ where: { createdAt: { gte: twelveMonthsAgo } }, select: { createdAt: true } }),
      prisma.membership.findMany({ where: { createdAt: { gte: twelveMonthsAgo } }, select: { createdAt: true, total: true } }),
      prisma.sale.findMany({ where: { createdAt: { gte: twelveMonthsAgo } }, select: { createdAt: true, total: true } }),
    ]);

  const months = last12Months();
  const usersByMonth = Object.fromEntries(months.map((m) => [m.key, 0]));
  clientsLast12mo.forEach((c) => {
    const k = monthKey(c.createdAt);
    if (k in usersByMonth) usersByMonth[k] += 1;
  });

  const incomeByMonth = Object.fromEntries(months.map((m) => [m.key, 0]));
  membershipsLast12mo.forEach((m) => {
    const k = monthKey(m.createdAt);
    if (k in incomeByMonth) incomeByMonth[k] += m.total;
  });
  salesLast12mo.forEach((s) => {
    const k = monthKey(s.createdAt);
    if (k in incomeByMonth) incomeByMonth[k] += s.total;
  });

  const currentMonthKey = monthKey(now);

  res.json({
    kpis: {
      activeUsers: activeClients.length,
      activeMemberships: activeMembershipsCount,
      expiringSoon: expiringSoonCount,
      todaySales: (todaySales._sum.total || 0) + (todayMemberships._sum.total || 0),
    },
    usersChart: months.map((m) => ({ month: m.label, count: usersByMonth[m.key] })),
    incomeChart: months.map((m) => ({ month: m.label, income: Math.round(incomeByMonth[m.key]) })),
    currentMonthIncome: Math.round(incomeByMonth[currentMonthKey] || 0),
  });
});

module.exports = router;
