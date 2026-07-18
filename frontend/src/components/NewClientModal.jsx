import { useState } from 'react';
import Modal from './Modal';
import ImageUploader from './ImageUploader';
import FaceCapture from './FaceCapture';
import api, { errorMessage } from '../api';
import { SEX_OPTIONS } from '../constants';

const emptyForm = {
  photo: null,
  firstName: '',
  lastName: '',
  documentId: '',
  sex: '',
  age: '',
  phone: '',
  email: '',
  password: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  faceDescriptor: null,
};

export default function NewClientModal({ onClose, onCreated }) {
  const [form, setForm] = useState(emptyForm);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const setDocumentId = (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, documentId: value, password: passwordTouched ? f.password : value }));
  };

  const setPassword = (e) => {
    setPasswordTouched(true);
    setForm((f) => ({ ...f, password: e.target.value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.faceDescriptor) {
      setError('El registro de FaceID es obligatorio para los clientes: se usa para validar el ingreso al gimnasio.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/clients', form);
      onCreated(data.client);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Nuevo registro" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <ImageUploader round label="foto" value={form.photo} onChange={(v) => setForm((f) => ({ ...f, photo: v }))} />
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nombre *
            <input required value={form.firstName} onChange={set('firstName')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Apellido *
            <input required value={form.lastName} onChange={set('lastName')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Número de identidad *
            <input required value={form.documentId} onChange={setDocumentId} className="input" />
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
            Correo electrónico
            <input type="email" value={form.email} onChange={set('email')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Contraseña (portal del cliente)
            <input value={form.password} onChange={setPassword} placeholder={form.documentId || 'Documento de identidad'} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nombre contacto de emergencia
            <input value={form.emergencyContactName} onChange={set('emergencyContactName')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Número contacto de emergencia
            <input value={form.emergencyContactPhone} onChange={set('emergencyContactPhone')} className="input" />
          </label>
        </div>
        <p className="-mt-2 text-xs text-slate-400">
          Con el correo electrónico y esta contraseña, el cliente accede a su portal (rol Cliente). Por defecto es su
          número de identidad; puede escribir una distinta.
        </p>

        <FaceCapture
          required
          descriptor={form.faceDescriptor}
          onCaptured={(descriptor) => setForm((f) => ({ ...f, faceDescriptor: descriptor }))}
          onClear={() => setForm((f) => ({ ...f, faceDescriptor: null }))}
        />

        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button disabled={busy || !form.faceDescriptor} className="btn-primary disabled:opacity-40">
            {busy ? 'Registrando…' : 'Registrar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
