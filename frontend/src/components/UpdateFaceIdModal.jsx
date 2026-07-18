import { useState } from 'react';
import Modal from './Modal';
import FaceCapture from './FaceCapture';
import { errorMessage } from '../api';

// "Actualizar FaceID": vuelve a capturar y reemplaza el descriptor biométrico de un
// cliente ya existente, sin tocar el resto de sus datos.
export default function UpdateFaceIdModal({ title = 'Actualizar FaceID', onClose, onSave }) {
  const [descriptor, setDescriptor] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await onSave(descriptor);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose} width="max-w-sm">
      <div className="space-y-4">
        <FaceCapture descriptor={descriptor} onCaptured={setDescriptor} onClear={() => setDescriptor(null)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="button" onClick={save} disabled={!descriptor || busy} className="btn-primary disabled:opacity-40">
            {busy ? 'Guardando…' : 'Guardar FaceID'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
