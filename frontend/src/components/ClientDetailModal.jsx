import { useState } from 'react';
import Modal from './Modal';
import ImageUploader from './ImageUploader';
import ConfirmPasswordModal from './ConfirmPasswordModal';
import api, { errorMessage } from '../api';
import { SEX_OPTIONS } from '../constants';

export default function ClientDetailModal({ client, onClose, onUpdated, onDeleted }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...client });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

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
    <Modal title="Ver datos completos" onClose={onClose}>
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
            Número de identidad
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
          title="Eliminar registro"
          message={`Esta acción eliminará permanentemente el registro de ${client.firstName} ${client.lastName}.`}
          onClose={() => setShowDelete(false)}
          onConfirm={async (password) => {
            await api.delete(`/clients/${client.id}`, { data: { password } });
            onDeleted(client.id);
            setShowDelete(false);
          }}
        />
      )}
    </Modal>
  );
}
