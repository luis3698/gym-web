import { useEffect, useState } from 'react';
import Modal from './Modal';
import ConfirmModal from './ConfirmModal';
import api, { errorMessage } from '../api';
import { DURATIONS } from '../constants';

export default function TariffsModal({ onClose }) {
  const [tariffs, setTariffs] = useState({ DAY_1: '', DAY_7: '', DAY_15: '', MONTH: '' });
  const [extraMonthPrice, setExtraMonthPrice] = useState('');
  const [services, setServices] = useState([]);
  const [newService, setNewService] = useState({ name: '', price: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/tariffs');
      const t = { DAY_1: '', DAY_7: '', DAY_15: '', MONTH: '' };
      data.inscriptionTariffs.forEach((it) => { t[it.duration] = it.price; });
      setTariffs(t);
      setExtraMonthPrice(data.extraMonthPrice || '');
      setServices(data.services);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveTariffs = async () => {
    setBusy(true);
    setError('');
    setOkMsg('');
    try {
      await api.put('/tariffs/inscription', { tariffs, extraMonthPrice });
      setOkMsg('Tarifas de inscripción actualizadas.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const addService = async () => {
    if (!newService.name || !newService.price) return;
    setError('');
    try {
      const { data } = await api.post('/tariffs/services', newService);
      setServices((s) => [...s, data.service]);
      setNewService({ name: '', price: '' });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const updateService = async (id, patch) => {
    setError('');
    try {
      const { data } = await api.put(`/tariffs/services/${id}`, patch);
      setServices((s) => s.map((x) => (x.id === id ? data.service : x)));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removeService = async (id) => {
    setError('');
    await api.delete(`/tariffs/services/${id}`);
    setServices((s) => s.filter((x) => x.id !== id));
  };

  if (loading) {
    return (
      <Modal title="Crear tarifas" onClose={onClose}>
        <p className="text-sm text-slate-500">Cargando…</p>
      </Modal>
    );
  }

  return (
    <Modal title="Crear tarifas" onClose={onClose} width="max-w-2xl">
      <div className="space-y-6">
        <section>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Tarifas de inscripción</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.keys(DURATIONS).map((d) => (
              <label key={d} className="flex flex-col gap-1 text-left text-sm text-slate-600">
                {DURATIONS[d]}
                <input
                  type="number"
                  min="1"
                  value={tariffs[d]}
                  onChange={(e) => setTariffs((t) => ({ ...t, [d]: e.target.value }))}
                  className="input"
                />
              </label>
            ))}
            <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
              Valor por mes adicional
              <input
                type="number"
                min="1"
                value={extraMonthPrice}
                onChange={(e) => setExtraMonthPrice(e.target.value)}
                className="input"
              />
            </label>
          </div>
          <button onClick={saveTariffs} disabled={busy} className="btn-primary mt-3">
            {busy ? 'Guardando…' : 'Guardar tarifas'}
          </button>
          {okMsg && <p className="mt-2 text-sm text-emerald-600">{okMsg}</p>}
        </section>

        <section className="border-t pt-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Tarifas de servicios complementarios</h3>
          <div className="space-y-2">
            {services.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <input
                  value={s.name}
                  onChange={(e) => setServices((list) => list.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)))}
                  onBlur={(e) => updateService(s.id, { name: e.target.value })}
                  className="input flex-1"
                />
                <input
                  type="number"
                  value={s.price}
                  onChange={(e) => setServices((list) => list.map((x) => (x.id === s.id ? { ...x, price: e.target.value } : x)))}
                  onBlur={(e) => updateService(s.id, { price: e.target.value })}
                  className="input w-32"
                />
                <button type="button" onClick={() => setPendingDelete(s)} className="text-sm text-red-500 hover:underline">Eliminar</button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input
              placeholder="Nuevo servicio"
              value={newService.name}
              onChange={(e) => setNewService((f) => ({ ...f, name: e.target.value }))}
              className="input flex-1"
            />
            <input
              type="number"
              placeholder="Valor"
              value={newService.price}
              onChange={(e) => setNewService((f) => ({ ...f, price: e.target.value }))}
              className="input w-32"
            />
            <button onClick={addService} className="btn-secondary whitespace-nowrap">+ Agregar servicio</button>
          </div>
        </section>

        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {pendingDelete && (
        <ConfirmModal
          title="Eliminar servicio complementario"
          message={`"${pendingDelete.name}" dejará de ofrecerse en nuevas inscripciones. Las inscripciones ya registradas con este servicio se conservan.`}
          confirmLabel="Eliminar servicio"
          onClose={() => setPendingDelete(null)}
          onConfirm={() => removeService(pendingDelete.id)}
        />
      )}
    </Modal>
  );
}
