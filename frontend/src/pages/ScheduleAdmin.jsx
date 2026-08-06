import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api';
import ImageUploader from '../components/ImageUploader';
import ConfirmModal from '../components/ConfirmModal';
import { DAYS_OF_WEEK, SCHEDULE_CATEGORIES } from '../constants';

const emptyForm = {
  id: null,
  title: '',
  description: '',
  category: SCHEDULE_CATEGORIES[0],
  image: null,
  dayOfWeek: 1,
  startTime: '06:00',
  endTime: '07:00',
};

export default function ScheduleAdmin() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/schedule');
      setEvents(data.events);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible cargar el cronograma.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const resetForm = () => {
    setForm(emptyForm);
    setEditing(false);
  };

  const editEvent = (ev) => {
    setForm({
      id: ev.id,
      title: ev.title,
      description: ev.description || '',
      category: ev.category,
      image: ev.image || null,
      dayOfWeek: ev.dayOfWeek,
      startTime: ev.startTime,
      endTime: ev.endTime,
    });
    setEditing(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) {
        const { data } = await api.put(`/schedule/${form.id}`, form);
        setEvents((list) => list.map((ev) => (ev.id === form.id ? data.event : ev)));
      } else {
        const { data } = await api.post('/schedule', form);
        setEvents((list) => [...list, data.event]);
      }
      resetForm();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    await api.delete(`/schedule/${id}`);
    setEvents((list) => list.filter((ev) => ev.id !== id));
    if (form.id === id) resetForm();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Cronograma de actividades — Administración</h1>
      <p className="text-sm text-slate-500">
        Programación semanal recurrente (clases, caminatas, rutas de running, etc.) visible para los clientes.
      </p>

      <form onSubmit={submit} className="card space-y-4">
        <h2 className="text-sm font-semibold text-slate-700">{editing ? 'Editar actividad' : 'Nueva actividad'}</h2>
        <ImageUploader label="imagen" defaultAspect={4 / 3} value={form.image} onChange={(v) => setForm((f) => ({ ...f, image: v }))} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="col-span-2 flex flex-col gap-1 text-sm text-slate-600 sm:col-span-1">
            Título *
            <input required value={form.title} onChange={set('title')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Categoría *
            <select required value={form.category} onChange={set('category')} className="input">
              {SCHEDULE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Día de la semana *
            <select required value={form.dayOfWeek} onChange={set('dayOfWeek')} className="input">
              {DAYS_OF_WEEK.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Hora de inicio *
            <input required type="time" value={form.startTime} onChange={set('startTime')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Hora de fin *
            <input required type="time" value={form.endTime} onChange={set('endTime')} className="input" />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Descripción
          <textarea rows={2} value={form.description} onChange={set('description')} className="input" />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button disabled={busy} className="btn-primary">
            {busy ? 'Guardando…' : editing ? 'Guardar cambios' : '+ Agregar actividad'}
          </button>
          {editing && <button type="button" onClick={resetForm} className="btn-secondary">Cancelar edición</button>}
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DAYS_OF_WEEK.map((day, i) => (
            <div key={day} className="card">
              <h3 className="mb-2 text-sm font-semibold text-slate-700">{day}</h3>
              <div className="space-y-2">
                {events.filter((ev) => ev.dayOfWeek === i).map((ev) => (
                  <div key={ev.id} className="rounded-md border border-slate-200 p-2 text-sm">
                    {ev.image && <img src={ev.image} alt="" className="mb-2 h-20 w-full rounded object-cover" />}
                    <p className="font-medium text-slate-800">{ev.startTime} – {ev.endTime} · {ev.title}</p>
                    <p className="text-xs text-indigo-600">{ev.category}</p>
                    {ev.description && <p className="text-xs text-slate-500">{ev.description}</p>}
                    <div className="mt-1 flex gap-2">
                      <button onClick={() => editEvent(ev)} className="text-xs text-indigo-600 hover:underline">Editar</button>
                      <button onClick={() => setPendingDelete(ev)} className="text-xs text-red-600 hover:underline">Eliminar</button>
                    </div>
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

      {pendingDelete && (
        <ConfirmModal
          title="Eliminar actividad"
          message={`Se eliminará permanentemente la actividad "${pendingDelete.title}" (${DAYS_OF_WEEK[pendingDelete.dayOfWeek]} ${pendingDelete.startTime}). Esta acción no se puede deshacer.`}
          onClose={() => setPendingDelete(null)}
          onConfirm={() => remove(pendingDelete.id)}
        />
      )}
    </div>
  );
}
