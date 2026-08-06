const prisma = require('./db');
const { addMonths } = require('./utils');

function midnight(date) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Sistema de rachas estilo TikTok: la racha se pierde únicamente cuando el cliente
// deja de asistir durante MÁS de dos días consecutivos (es decir, saltarse 1 o 2 días
// no la rompe; el tercer día sin asistir sí). `dates` son fechas de asistencia
// (medianoche local), no necesariamente ordenadas ni únicas.
//
// La regla se traduce a una única constante: entre dos asistencias puede haber como
// máximo 3 días de diferencia (= 2 días saltados). El mismo número decide si la racha
// sigue viva hoy; usar dos umbrales distintos hacía que una racha se mostrara rota
// cuando aún debía contar (ver `alive` más abajo).
const MAX_GAP_DAYS = 3;

function computeStreak(dates, today = new Date()) {
  const uniqueSorted = [...new Set(dates.map((d) => midnight(d).getTime()))]
    .sort((a, b) => a - b)
    .map((t) => new Date(t));

  if (uniqueSorted.length === 0) {
    return { current: 0, longest: 0, lastDate: null, daysSinceLast: null, alive: false };
  }

  let current = 1;
  let longest = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const gapDays = Math.round((uniqueSorted[i] - uniqueSorted[i - 1]) / 86400000);
    current = gapDays <= MAX_GAP_DAYS ? current + 1 : 1;
    longest = Math.max(longest, current);
  }

  const lastDate = uniqueSorted[uniqueSorted.length - 1];
  const todayMidnight = midnight(today);
  const daysSinceLast = Math.round((todayMidnight - lastDate) / 86400000);
  const alive = daysSinceLast <= MAX_GAP_DAYS;

  return { current: alive ? current : 0, longest, lastDate, daysSinceLast, alive };
}

// Registra la asistencia de hoy para el cliente si aún no existía (idempotente:
// varias validaciones de FaceID el mismo día no duplican el registro).
async function recordAttendanceIfNeeded(clientId) {
  const today = midnight(new Date());
  const existing = await prisma.attendance.findUnique({
    where: { clientId_date: { clientId, date: today } },
  });
  if (existing) return { created: false };
  await prisma.attendance.create({ data: { clientId, date: today } });
  return { created: true };
}

async function getAttendanceSummary(clientId, monthsBack = 6) {
  const since = addMonths(new Date(), -monthsBack);
  const records = await prisma.attendance.findMany({
    where: { clientId, date: { gte: midnight(since) } },
    orderBy: { date: 'asc' },
  });
  const dates = records.map((r) => r.date);
  const streak = computeStreak(dates);
  return { dates, streak };
}

module.exports = { computeStreak, recordAttendanceIfNeeded, getAttendanceSummary, midnight };
