import { useState } from 'react';
import Modal from './Modal';
import api, { errorMessage } from '../api';
import { SEX_OPTIONS, PASSWORD_POLICY_TEXT, isStrongPassword } from '../constants';

// "Editar perfil" del rol Cliente: datos personales (nombre, apellido, edad, género) y,
// opcionalmente, cambio de contraseña (se pide dos veces para validar que coincidan).
export default function EditClientProfileModal({ user, onClose, onSaved }) {
  const [firstName, setFirstName] = useState(user.firstName || '');
  const [lastName, setLastName] = useState(user.lastName || '');
  const [age, setAge] = useState(user.age || '');
  const [sex, setSex] = useState(user.sex || '');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!firstName || !lastName) {
      setError('Nombre y apellido son obligatorios.');
      return;
    }
    const wantsPasswordChange = newPassword || newPasswordConfirm;
    if (wantsPasswordChange && newPassword !== newPasswordConfirm) {
      setError('La nueva contraseña no coincide en ambos campos.');
      return;
    }
    // La contraseña se valida ANTES de guardar los datos personales: como son dos
    // peticiones distintas, una contraseña débil dejaba el perfil ya actualizado y
    // mostraba un error, dando a entender que no se había guardado nada.
    if (wantsPasswordChange && !isStrongPassword(newPassword)) {
      setError(PASSWORD_POLICY_TEXT);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const { data } = await api.put('/clients/me', { firstName, lastName, age, sex });
      if (wantsPasswordChange) {
        await api.put('/clients/me/password', { newPassword, newPasswordConfirm });
      }
      onSaved(data.client);
      setOk(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (ok) {
    return (
      <Modal title="Editar perfil" onClose={onClose} width="max-w-sm">
        <div className="space-y-4 text-center">
          <p className="text-sm text-emerald-600">Perfil actualizado correctamente.</p>
          <button onClick={onClose} className="btn-primary">Cerrar</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Editar perfil" onClose={onClose} width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nombre *
            <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Apellido *
            <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Edad
            <input type="number" min="0" value={age} onChange={(e) => setAge(e.target.value)} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Género
            <select value={sex} onChange={(e) => setSex(e.target.value)} className="input">
              <option value="">Seleccione</option>
              {SEX_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>

        <div className="space-y-2 border-t pt-3">
          <p className="text-sm font-medium text-slate-700">Cambiar contraseña (opcional)</p>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nueva contraseña
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Confirmar nueva contraseña
            <input type="password" value={newPasswordConfirm} onChange={(e) => setNewPasswordConfirm(e.target.value)} className="input" />
          </label>
          <p className="text-xs text-slate-500">{PASSWORD_POLICY_TEXT}</p>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button disabled={busy} className="btn-primary">{busy ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
      </form>
    </Modal>
  );
}
