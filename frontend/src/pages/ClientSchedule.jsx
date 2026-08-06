import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api';
import { DAYS_OF_WEEK } from '../constants';

export default function ClientSchedule() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/schedule')
      .then(({ data }) => !cancelled && setEvents(data.events))
      .catch((err) => !cancelled && setError(errorMessage(err, 'No fue posible cargar el cronograma.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const todayDow = new Date().getDay();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Cronograma de actividades</h1>
        <p className="text-sm text-slate-500">Programación semanal de clases y actividades del gimnasio.</p>
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DAYS_OF_WEEK.map((day, i) => (
            <div key={day} className={`card ${i === todayDow ? 'ring-2 ring-indigo-400' : ''}`}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                {day}
                {i === todayDow && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-600">Hoy</span>}
              </h3>
              <div className="space-y-2">
                {events.filter((ev) => ev.dayOfWeek === i).map((ev) => (
                  <div key={ev.id} className="rounded-md border border-slate-200 p-2 text-sm">
                    {ev.image && <img src={ev.image} alt="" className="mb-2 h-20 w-full rounded object-cover" />}
                    <p className="font-medium text-slate-800">{ev.startTime} – {ev.endTime}</p>
                    <p className="text-slate-700">{ev.title}</p>
                    <p className="text-xs text-indigo-600">{ev.category}</p>
                    {ev.description && <p className="text-xs text-slate-500">{ev.description}</p>}
                  </div>
                ))}
                {events.filter((ev) => ev.dayOfWeek === i).length === 0 && (
                  <p className="text-xs text-slate-400">Sin actividades.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
