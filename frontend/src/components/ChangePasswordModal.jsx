import { useState } from 'react';
import Modal from './Modal';
import api, { errorMessage } from '../api';
import { PASSWORD_POLICY_TEXT, isStrongPassword } from '../constants';

export default function ChangePasswordModal({ onClose }) {
  const [form, setForm] = useState({
    currentPassword: '',
    currentPasswordConfirm: '',
    newPassword: '',
    newPasswordConfirm: '',
  });
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    // Comprobaciones locales antes de enviar, para dar respuesta inmediata; el servidor
    // vuelve a validar todo de todos modos.
    if (form.currentPassword !== form.currentPasswordConfirm) {
      setError('La contraseña actual no coincide en ambos campos.');
      return;
    }
    if (form.newPassword !== form.newPasswordConfirm) {
      setError('La nueva contraseña no coincide en ambos campos.');
      return;
    }
    if (!isStrongPassword(form.newPassword)) {
      setError(PASSWORD_POLICY_TEXT);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.put('/users/me/password', form);
      setOk(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Cambiar contraseña" onClose={onClose} width="max-w-sm">
      {ok ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-emerald-600">Contraseña actualizada correctamente.</p>
          <button onClick={onClose} className="btn-primary">Cerrar</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Contraseña actual
            <input type="password" required value={form.currentPassword} onChange={set('currentPassword')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Confirmar contraseña actual
            <input type="password" required value={form.currentPasswordConfirm} onChange={set('currentPasswordConfirm')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Nueva contraseña
            <input type="password" required value={form.newPassword} onChange={set('newPassword')} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Confirmar nueva contraseña
            <input type="password" required value={form.newPasswordConfirm} onChange={set('newPasswordConfirm')} className="input" />
          </label>
          <p className="text-xs text-slate-500">{PASSWORD_POLICY_TEXT}</p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
            <button disabled={busy} className="btn-primary">{busy ? 'Actualizando…' : 'Actualizar contraseña'}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
