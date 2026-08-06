import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '../api';
import NewClientModal from '../components/NewClientModal';
import ClientDetailModal from '../components/ClientDetailModal';
import { SEX_OPTIONS } from '../constants';

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [document, setDocument] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ sex: '', minAge: '', maxAge: '' });
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  // Se guarda en un ref (no en estado) para poder cancelar la petición anterior:
  // sin esto, si la respuesta sin filtro llega después de la filtrada, la pisa
  // y el filtro por documento parece "no funcionar".
  const abortRef = useRef(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    const params = { document };
    if (filters.sex) params.sex = filters.sex;
    if (filters.minAge) params.minAge = filters.minAge;
    if (filters.maxAge) params.maxAge = filters.maxAge;
    try {
      const { data } = await api.get('/clients', { params, signal: controller.signal });
      setClients(data.clients);
      setLoading(false);
    } catch (err) {
      // Una petición cancelada es la búsqueda anterior siendo reemplazada: no es un
      // error y la siguiente sigue en curso, así que ni se avisa ni se apaga el "Cargando…".
      if (err.code === 'ERR_CANCELED') return;
      setError(errorMessage(err, 'No fue posible cargar los registros.'));
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document, filters]);

  // Filtrado en vivo: se vuelve a buscar automáticamente al escribir (con un
  // pequeño debounce), además del botón "Buscar" para una búsqueda inmediata.
  useEffect(() => {
    const timeout = setTimeout(() => load(), 350);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document, filters]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-800">Registro de usuarios</h1>
        <button onClick={() => setShowNew(true)} className="btn-primary">+ Nuevo registro</button>
      </div>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-1 min-w-[200px] flex-col gap-1 text-sm text-slate-600">
            Buscar por número de identidad
            <input
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              className="input"
              placeholder="Documento…"
            />
          </label>
          <button onClick={() => load()} className="btn-secondary">Buscar</button>
          <button onClick={() => setShowFilters((v) => !v)} className="btn-secondary">Filtrar</button>
        </div>
        {showFilters && (
          <div className="flex flex-wrap items-end gap-3 border-t pt-3">
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              Sexo
              <select value={filters.sex} onChange={(e) => setFilters((f) => ({ ...f, sex: e.target.value }))} className="input">
                <option value="">Todos</option>
                {SEX_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              Edad mínima
              <input type="number" value={filters.minAge} onChange={(e) => setFilters((f) => ({ ...f, minAge: e.target.value }))} className="input w-28" />
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              Edad máxima
              <input type="number" value={filters.maxAge} onChange={(e) => setFilters((f) => ({ ...f, maxAge: e.target.value }))} className="input w-28" />
            </label>
            <button onClick={() => load()} className="btn-primary">Aplicar filtros</button>
          </div>
        )}
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {clients.map((c) => (
            <div key={c.id} className="card flex flex-col items-center gap-2 text-center">
              <div className="h-16 w-16 overflow-hidden rounded-full bg-slate-100">
                {c.photo ? (
                  <img src={c.photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl text-slate-400">{c.firstName?.[0]}</div>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">{c.firstName} {c.lastName}</p>
                <p className="text-xs text-slate-500">{c.documentId}</p>
              </div>
              <button onClick={() => setSelected(c)} className="btn-secondary w-full text-xs">Ver datos completos</button>
            </div>
          ))}
          {clients.length === 0 && <p className="col-span-full text-sm text-slate-500">No se encontraron registros.</p>}
        </div>
      )}

      {showNew && (
        <NewClientModal onClose={() => setShowNew(false)} onCreated={(c) => setClients((list) => [c, ...list])} />
      )}
      {selected && (
        <ClientDetailModal
          client={selected}
          onClose={() => setSelected(null)}
          onUpdated={(c) => {
            setClients((list) => list.map((x) => (x.id === c.id ? c : x)));
            setSelected(c);
          }}
          onDeleted={(id) => {
            setClients((list) => list.filter((x) => x.id !== id));
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}
