import { useEffect, useState } from 'react';
import Modal from './Modal';
import ImageUploader from './ImageUploader';
import ConfirmPasswordModal from './ConfirmPasswordModal';
import api, { errorMessage } from '../api';
import { BLOOD_TYPES, ROLES, STAFF_ROLES, SEX_OPTIONS } from '../constants';
import { useAuth } from '../AuthContext';

export default function ManageUsersModal({ onClose }) {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users');
      setUsers(data.users);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (selected) {
    return (
      <UserDetail
        user={selected}
        onBack={() => setSelected(null)}
        onUpdated={(u) => {
          setUsers((list) => list.map((x) => (x.id === u.id ? u : x)));
          setSelected(u);
        }}
        onDeleted={(id) => {
          setUsers((list) => list.filter((x) => x.id !== id));
          setSelected(null);
        }}
        onClose={onClose}
        currentUserId={me.id}
      />
    );
  }

  return (
    <Modal title="Administrar usuarios" onClose={onClose} width="max-w-3xl">
      {loading && <p className="text-sm text-slate-500">Cargando…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {users.map((u) => (
          <div key={u.id} className="card flex flex-col items-center gap-2 text-center">
            <div className="h-16 w-16 overflow-hidden rounded-full bg-slate-100">
              {u.photo ? (
                <img src={u.photo} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xl text-slate-400">
                  {u.firstName?.[0]}
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">{u.firstName} {u.lastName}</p>
              <p className="text-xs text-slate-500">{ROLES[u.role]}</p>
            </div>
            <button onClick={() => setSelected(u)} className="btn-secondary w-full text-xs">Ver completo</button>
          </div>
        ))}
      </div>
      {!loading && users.length === 0 && <p className="text-sm text-slate-500">No hay usuarios registrados.</p>}
    </Modal>
  );
}

function UserDetail({ user, onBack, onUpdated, onDeleted, onClose, currentUserId, onSelfLogout }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...user });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.put(`/users/${user.id}`, form);
      onUpdated(data.user);
      setEditing(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const isSelf = user.id === currentUserId;

  return (
    <Modal title={`Usuario: ${user.firstName} ${user.lastName}`} onClose={onClose} width="max-w-lg">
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
            Rol
            <select disabled={!editing} value={form.role} onChange={set('role')} className="input disabled:bg-slate-50">
              {Object.entries(STAFF_ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Usuario
            <input disabled value={form.username} className="input disabled:bg-slate-50" />
          </label>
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
            Correo
            <input disabled={!editing} type="email" value={form.email} onChange={set('email')} className="input disabled:bg-slate-50" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Tipo de sangre
            <select disabled={!editing} value={form.bloodType || ''} onChange={set('bloodType')} className="input disabled:bg-slate-50">
              <option value="">Seleccione</option>
              {BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex items-center justify-between border-t pt-3">
          <button
            type="button"
            disabled={isSelf}
            title={isSelf ? 'No puede eliminar su propio usuario' : ''}
            onClick={() => setShowDelete(true)}
            className="text-sm font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-300 disabled:no-underline"
          >
            Eliminar usuario
          </button>
          {editing && (
            <button disabled={busy} className="btn-primary">{busy ? 'Guardando…' : 'Guardar datos'}</button>
          )}
        </div>
      </form>

      {showDelete && (
        <ConfirmPasswordModal
          title="Eliminar usuario"
          message={`Esta acción eliminará permanentemente a ${user.firstName} ${user.lastName}.`}
          onClose={() => setShowDelete(false)}
          onConfirm={async (password) => {
            await api.delete(`/users/${user.id}`, { data: { password } });
            onDeleted(user.id);
            setShowDelete(false);
          }}
        />
      )}
    </Modal>
  );
}
