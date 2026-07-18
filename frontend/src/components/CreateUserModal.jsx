import { useState } from 'react';
import Modal from './Modal';
import ImageUploader from './ImageUploader';
import api, { errorMessage } from '../api';
import { BLOOD_TYPES, STAFF_ROLES, SEX_OPTIONS } from '../constants';

// El personal (Administrador/Caja/Entrenador) no requiere FaceID: el control de
// acceso biométrico solo aplica al rol Cliente.
const emptyForm = {
  photo: null,
  role: '',
  firstName: '',
  lastName: '',
  documentId: '',
  sex: '',
  age: '',
  phone: '',
  email: '',
  username: '',
  password: '',
  bloodType: '',
};

export default function CreateUserModal({ onClose, onCreated }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/users', form);
      onCreated(data.user);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Crear nuevo usuario" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <ImageUploader round label="foto" value={form.photo} onChange={(v) => setForm((f) => ({ ...f, photo: v }))} />
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Rol *
            <select required value={form.role} onChange={set('role')} className="input">
              <option value="">Seleccione</option>
              {Object.entries(STAFF_ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Tipo de sangre
            <select value={form.bloodType} onChange={set('bloodType')} className="input">
              <option value="">Seleccione</option>
              {BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nombre *
            <input required value={form.firstName} onChange={set('firstName')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Apellido *
            <input required value={form.lastName} onChange={set('lastName')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Documento de identidad *
            <input required value={form.documentId} onChange={set('documentId')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Sexo
            <select value={form.sex} onChange={set('sex')} className="input">
              <option value="">Seleccione</option>
              {SEX_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Edad
            <input type="number" min="0" value={form.age} onChange={set('age')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Número de contacto
            <input value={form.phone} onChange={set('phone')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Correo electrónico *
            <input type="email" required value={form.email} onChange={set('email')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nombre de usuario *
            <input required value={form.username} onChange={set('username')} className="input" />
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-left text-sm text-slate-600">
            Contraseña *
            <input type="password" required value={form.password} onChange={set('password')} className="input" />
            <span className="text-xs text-slate-500">Mínimo 8 caracteres, mayúscula, minúscula, número y carácter especial.</span>
          </label>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button disabled={busy} className="btn-primary">{busy ? 'Creando…' : 'Crear usuario'}</button>
        </div>
      </form>
    </Modal>
  );
}
