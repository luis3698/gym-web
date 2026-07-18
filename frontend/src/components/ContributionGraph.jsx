// Gráfico de asistencia estilo GitHub: una cuadrícula de semanas x días donde cada
// celda representa un día; se resalta si el cliente asistió (validado por FaceID).
export default function ContributionGraph({ dates, weeksBack = 26 }) {
  const dateSet = new Set(dates.map((d) => new Date(d).toDateString()));
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = new Date(today);
  start.setDate(start.getDate() - weeksBack * 7);
  start.setDate(start.getDate() - start.getDay()); // alinear al domingo

  const weeks = [];
  const cursor = new Date(start);
  while (cursor <= today) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      week.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }

  return (
    <div className="overflow-x-auto">
      <div className="flex w-max gap-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((day, di) => {
              const isFuture = day > today;
              const attended = dateSet.has(day.toDateString());
              return (
                <div
                  key={di}
                  title={`${day.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}${attended ? ' — Asistió' : ''}`}
                  className={`h-3 w-3 rounded-sm ${
                    isFuture ? 'bg-transparent' : attended ? 'bg-emerald-500' : 'bg-slate-200'
                  }`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
        <span>Menos</span>
        <span className="h-3 w-3 rounded-sm bg-slate-200" />
        <span className="h-3 w-3 rounded-sm bg-emerald-500" />
        <span>Asistió</span>
      </div>
    </div>
  );
}
