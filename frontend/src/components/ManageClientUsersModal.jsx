import { useEffect, useState } from 'react';
import Modal from './Modal';
import ImageUploader from './ImageUploader';
import ConfirmPasswordModal from './ConfirmPasswordModal';
import UpdateFaceIdModal from './UpdateFaceIdModal';
import api, { errorMessage } from '../api';
import { SEX_OPTIONS } from '../constants';

export default function ManageClientUsersModal({ onClose }) {
  const [clients, setClients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = async (term = search) => {
    setLoading(true);
    try {
      const { data } = await api.get('/clients', { params: term ? { search: term } : {} });
      setClients(data.clients);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => load(search), 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  if (selected) {
    return (
      <ClientDetail
        client={selected}
        onBack={() => setSelected(null)}
        onUpdated={(c) => {
          setClients((list) => list.map((x) => (x.id === c.id ? c : x)));
          setSelected(c);
        }}
        onDeleted={(id) => {
          setClients((list) => list.filter((x) => x.id !== id));
          setSelected(null);
        }}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal title="Administrar usuarios cliente" onClose={onClose} width="max-w-3xl">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por nombre o número de documento…"
        className="input mb-4"
      />
      {loading && <p className="text-sm text-slate-500">Cargando…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {clients.map((c) => (
          <div key={c.id} className="card flex flex-col items-center gap-2 text-center">
            <div className="h-16 w-16 overflow-hidden rounded-full bg-slate-100">
              {c.photo ? (
                <img src={c.photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xl text-slate-400">
                  {c.firstName?.[0]}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">{c.firstName} {c.lastName}</p>
              <p className="text-xs text-slate-500">{c.documentId}</p>
              {c.hasFaceId && <p className="text-xs text-emerald-600">✅ FaceID</p>}
            </div>
            <button onClick={() => setSelected(c)} className="btn-secondary w-full text-xs">Ver completo</button>
          </div>
        ))}
      </div>
      {!loading && clients.length === 0 && <p className="text-sm text-slate-500">No se encontraron clientes.</p>}
    </Modal>
  );
}

function ClientDetail({ client, onBack, onUpdated, onDeleted, onClose }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...client });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showFaceId, setShowFaceId] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.put(`/clients/${client.id}`, form);
      onUpdated(data.client);
      setEditing(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Cliente: ${client.firstName} ${client.lastName}`} onClose={onClose} width="max-w-lg">
      <button onClick={onBack} className="mb-3 text-sm text-indigo-600 hover:underline">← Volver al listado</button>

      <form onSubmit={save} className="space-y-4">
        <ImageUploader round label="foto" value={form.photo} onChange={(v) => setForm((f) => ({ ...f, photo: v }))} />

        <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2">
          <span className="text-sm font-medium text-slate-700">Editar datos</span>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`h-6 w-11 rounded-full transition-colors ${editing ? 'bg-indigo-600' : 'bg-slate-300'}`}
          >
            <span className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white transition-transform ${editing ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nombre
            <input disabled={!editing} value={form.firstName} onChange={set('firstName')} className="input disabled:bg-slate-50" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Apellido
            <input disabled={!editing} value={form.lastName} onChange={set('lastName')} className="input disabled:bg-slate-50" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Documento
            <input disabled={!editing} value={form.documentId} onChange={set('documentId')} className="input disabled:bg-slate-50" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Sexo
            <select disabled={!editing} value={form.sex || ''} onChange={set('sex')} className="input disabled:bg-slate-50">
              <option value="">Seleccione</option>
              {SEX_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Edad
            <input disabled={!editing} type="number" value={form.age || ''} onChange={set('age')} className="input disabled:bg-slate-50" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Contacto
            <input disabled={!editing} value={form.phone || ''} onChange={set('phone')} className="input disabled:bg-slate-50" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Correo (acceso al portal)
            <input disabled={!editing} type="email" value={form.email || ''} onChange={set('email')} className="input disabled:bg-slate-50" />
          </label>
          <div />
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Contacto de emergencia
            <input disabled={!editing} value={form.emergencyContactName || ''} onChange={set('emergencyContactName')} className="input disabled:bg-slate-50" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Teléfono de emergencia
            <input disabled={!editing} value={form.emergencyContactPhone || ''} onChange={set('emergencyContactPhone')} className="input disabled:bg-slate-50" />
          </label>
        </div>

        <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm">
          <span className="text-slate-600">
            FaceID: {client.hasFaceId ? <span className="font-medium text-emerald-600">registrado</span> : <span className="text-slate-400">no registrado</span>}
          </span>
          <button type="button" onClick={() => setShowFaceId(true)} className="btn-secondary text-xs">
            Actualizar FaceID
          </button>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex items-center justify-between border-t pt-3">
          <button
            type="button"
            onClick={() => setShowDelete(true)}
            className="text-sm font-medium text-red-600 hover:underline"
          >
            Eliminar usuario
          </button>
          {editing && <button disabled={busy} className="btn-primary">{busy ? 'Guardando…' : 'Guardar datos'}</button>}
        </div>
      </form>

      {showDelete && (
        <ConfirmPasswordModal
          title="Eliminar cliente"
          message={`Esta acción eliminará permanentemente a ${client.firstName} ${client.lastName}.`}
          onClose={() => setShowDelete(false)}
          onConfirm={async (password) => {
            await api.delete(`/clients/${client.id}`, { data: { password } });
            onDeleted(client.id);
            setShowDelete(false);
          }}
        />
      )}

      {showFaceId && (
        <UpdateFaceIdModal
          title={`Actualizar FaceID — ${client.firstName} ${client.lastName}`}
          onClose={() => setShowFaceId(false)}
          onSave={async (descriptor) => {
            const { data } = await api.put(`/clients/${client.id}/face`, { faceDescriptor: descriptor });
            onUpdated(data.client);
          }}
        />
      )}
    </Modal>
  );
}
