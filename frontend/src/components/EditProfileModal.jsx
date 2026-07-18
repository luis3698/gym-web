import { useState } from 'react';
import Modal from './Modal';
import ImageUploader from './ImageUploader';
import api, { errorMessage } from '../api';
import { BLOOD_TYPES, SEX_OPTIONS } from '../constants';

export default function EditProfileModal({ user, onClose, onSaved }) {
  const [form, setForm] = useState({
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    documentId: user.documentId || '',
    sex: user.sex || '',
    age: user.age || '',
    phone: user.phone || '',
    email: user.email || '',
    bloodType: user.bloodType || '',
    photo: user.photo || null,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.put('/users/me', form);
      onSaved(data.user);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Editar datos de perfil" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <ImageUploader round label="foto" value={form.photo} onChange={(v) => setForm((f) => ({ ...f, photo: v }))} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre *"><input required value={form.firstName} onChange={set('firstName')} className="input" /></Field>
          <Field label="Apellido *"><input required value={form.lastName} onChange={set('lastName')} className="input" /></Field>
          <Field label="Documento *"><input required value={form.documentId} onChange={set('documentId')} className="input" /></Field>
          <Field label="Sexo">
            <select value={form.sex} onChange={set('sex')} className="input">
              <option value="">Seleccione</option>
              {SEX_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Edad"><input type="number" min="0" value={form.age} onChange={set('age')} className="input" /></Field>
          <Field label="Contacto"><input value={form.phone} onChange={set('phone')} className="input" /></Field>
          <Field label="Correo electrónico *"><input type="email" required value={form.email} onChange={set('email')} className="input" /></Field>
          <Field label="Tipo de sangre">
            <select value={form.bloodType} onChange={set('bloodType')} className="input">
              <option value="">Seleccione</option>
              {BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </Field>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-md border px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
          <button disabled={busy} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {busy ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
      {label}
      {children}
    </label>
  );
}
