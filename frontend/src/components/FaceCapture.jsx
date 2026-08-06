import { useEffect, useRef, useState } from 'react';
import { captureFaceDescriptor, loadFaceApiModels, startCamera, stopCamera } from '../face';

// Paso de captura de FaceID reutilizado en "Crear nuevo usuario", "Nuevo registro" de
// cliente y "Actualizar FaceID". La cámara solo se activa cuando el usuario da clic en
// "Activar cámara" (nunca automáticamente) para pedir el permiso de forma explícita.
export default function FaceCapture({ descriptor, onCaptured, onClear, required = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [modelsError, setModelsError] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [busy, setBusy] = useState(false);
  const [captureError, setCaptureError] = useState('');

  useEffect(() => {
    loadFaceApiModels()
      .then(() => setModelsReady(true))
      .catch(() => setModelsError('No fue posible cargar el motor de reconocimiento facial.'));
  }, []);

  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      stopCamera(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  const activateCamera = async () => {
    setCameraError('');
    try {
      const stream = await startCamera(videoRef.current);
      // Si el modal se cerró mientras el navegador pedía permiso, hay que apagar este
      // stream: la limpieza del efecto ya se ejecutó y nadie más lo liberaría, dejando
      // la luz de la cámara encendida.
      if (unmountedRef.current) {
        stopCamera(stream);
        return;
      }
      streamRef.current = stream;
      setCameraOn(true);
    } catch (err) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Se denegó el permiso de la cámara. Actívelo en la configuración del navegador para continuar.'
          : err?.name === 'NotFoundError'
            ? 'No se detectó ninguna cámara conectada al equipo.'
            : err?.name === 'NotReadableError'
              ? 'La cámara está siendo usada por otra aplicación o pestaña. Ciérrela e intente de nuevo.'
              : 'No fue posible acceder a la cámara. Verifique que esté conectada y disponible.'
      );
    }
  };

  const capture = async () => {
    setBusy(true);
    setCaptureError('');
    try {
      const result = await captureFaceDescriptor(videoRef.current);
      if (!result) {
        setCaptureError('No se detectó ningún rostro. Ubique su cara frente a la cámara con buena iluminación e intente de nuevo.');
        return;
      }
      stopCamera(streamRef.current);
      streamRef.current = null;
      setCameraOn(false);
      onCaptured(result);
    } catch {
      setCaptureError('Ocurrió un error al procesar el rostro. Intente de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const retake = () => {
    onClear();
    setCaptureError('');
  };

  if (descriptor) {
    return (
      <div className="flex items-center gap-3 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2">
        <span className="text-xl">✅</span>
        <div className="flex-1 text-sm">
          <p className="font-medium text-emerald-700">FaceID capturado correctamente</p>
          <p className="text-xs text-emerald-600">Se usará para validar el ingreso por reconocimiento facial.</p>
        </div>
        <button type="button" onClick={retake} className="text-xs font-medium text-emerald-700 hover:underline">
          Volver a capturar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-md border border-slate-200 p-3">
      <p className="text-sm font-medium text-slate-700">FaceID (reconocimiento facial){required ? ' *' : ''}</p>
      {required && (
        <p className="text-xs text-amber-600">
          Obligatorio para clientes: se usa para validar el ingreso al gimnasio.
        </p>
      )}

      {modelsError && <p className="text-sm text-red-600">{modelsError}</p>}

      <div className="relative mx-auto h-48 w-64 overflow-hidden rounded-md bg-slate-900">
        <video ref={videoRef} muted playsInline className={`h-full w-full object-cover ${cameraOn ? '' : 'hidden'}`} />
        {!cameraOn && (
          <div className="flex h-full w-full items-center justify-center text-3xl text-slate-500">📷</div>
        )}
      </div>

      {cameraError && <p className="text-sm text-red-600">{cameraError}</p>}
      {captureError && <p className="text-sm text-red-600">{captureError}</p>}

      <div className="flex justify-center gap-2">
        {!cameraOn ? (
          <button
            type="button"
            onClick={activateCamera}
            disabled={!modelsReady}
            className="btn-secondary disabled:opacity-40"
          >
            {modelsReady ? '📷 Activar cámara' : 'Cargando motor de reconocimiento…'}
          </button>
        ) : (
          <button type="button" onClick={capture} disabled={busy} className="btn-primary">
            {busy ? 'Procesando…' : 'Capturar rostro'}
          </button>
        )}
      </div>
      <p className="text-center text-xs text-slate-400">
        Este registro se usa luego en la ventana de reconocimiento facial para validar el ingreso.
      </p>
    </div>
  );
}
