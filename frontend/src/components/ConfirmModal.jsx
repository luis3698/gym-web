import { useState } from 'react';
import Modal from './Modal';
import { errorMessage } from '../api';

// Confirmación simple (sin contraseña) para acciones destructivas de bajo riesgo:
// eliminar una publicación del blog, una actividad del cronograma, un producto del
// catálogo o un servicio complementario. Antes se ejecutaban al primer clic, sin aviso
// y sin posibilidad de deshacer. Para borrar personas se sigue usando
// ConfirmPasswordModal, que además exige la contraseña del usuario autenticado.
export default function ConfirmModal({
  title = 'Confirmar acción',
  message,
  confirmLabel = 'Eliminar',
  busyLabel = 'Eliminando…',
  onConfirm,
  onClose,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'No fue posible completar la acción.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose} width="max-w-sm">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">{message}</p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
