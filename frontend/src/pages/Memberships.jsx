import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api';
import MembershipModal from '../components/MembershipModal';

const statusStyles = {
  none: 'bg-slate-100 border-slate-300 text-slate-500',
  active: 'bg-blue-50 border-blue-400 text-blue-700',
  expired: 'bg-red-50 border-red-400 text-red-700',
};

const statusLabel = (c) => {
  if (c.membershipStatus === 'active') return `Vigente — ${c.daysLeft} día(s) restante(s)`;
  if (c.membershipStatus === 'expired') return 'Inscripción vencida';
  return 'Sin inscripción';
};

export default function Memberships() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [document, setDocument] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  // Sin try/catch, un fallo de red dejaba "Cargando…" en pantalla para siempre y el
  // error solo aparecía en la consola del navegador.
  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/memberships/board', { params: { document } });
      setClients(data.clients);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible cargar el tablero de inscripciones.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-800">Inscripción de gym</h1>

      <div className="card flex flex-wrap items-end gap-3">
        <label className="flex flex-1 min-w-[200px] flex-col gap-1 text-sm text-slate-600">
          Filtrar por número de documento
          <input
            value={document}
            onChange={(e) => setDocument(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            className="input"
            placeholder="Documento…"
          />
        </label>
        <button onClick={load} className="btn-secondary">Buscar</button>
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-slate-300" /> Sin inscripción</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-blue-400" /> Vigente</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-red-400" /> Vencida</span>
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {clients.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelected(c)}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center shadow-sm transition hover:shadow-md ${statusStyles[c.membershipStatus]}`}
            >
              <div className="h-16 w-16 overflow-hidden rounded-full bg-white/70">
                {c.photo ? (
                  <img src={c.photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl">{c.firstName?.[0]}</div>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold">{c.firstName} {c.lastName}</p>
                <p className="text-xs opacity-80">{c.documentId}</p>
              </div>
              <p className="text-xs font-medium">{statusLabel(c)}</p>
            </button>
          ))}
          {clients.length === 0 && <p className="col-span-full text-sm text-slate-500">No se encontraron clientes registrados.</p>}
        </div>
      )}

      {selected && (
        <MembershipModal
          client={selected}
          onClose={() => setSelected(null)}
          onPaid={load}
        />
      )}
    </div>
  );
}
