import { useEffect, useRef, useState } from 'react';
import api from '../api';
import { ROLES } from '../constants';
import { captureFaceDescriptor, findBestMatch, loadFaceApiModels, startCamera, stopCamera } from '../face';

const SCAN_INTERVAL_MS = 900;
const MATCH_DISPLAY_MS = 4500;
const NO_MATCH_DISPLAY_MS = 1800;
const ENTRIES_REFRESH_MS = 60000;
// Para evitar registros consecutivos de la misma persona: una vez validado el ingreso,
// no vuelve a procesarse durante 5 minutos aunque siga frente a la cámara.
const RECOGNITION_COOLDOWN_MS = 5 * 60 * 1000;

// Ventana independiente de reconocimiento facial (RF ampliación FaceID). Se abre
// automáticamente al iniciar sesión el personal (Login.jsx + faceIdWindow.js) y se
// mantiene activa mostrando la cámara en vivo mientras dure la sesión. Corre
// enteramente en el navegador con face-api.js: ver PROGRESS.md sección "FaceID".
export default function FaceIdMonitor() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const entriesRef = useRef([]);
  const busyRef = useRef(false);
  const scanTimerRef = useRef(null);
  const recentlyRecognizedRef = useRef(new Map()); // `${kind}:${id}` -> timestamp del último ingreso validado

  const [phase, setPhase] = useState('loading'); // loading | scanning | matched | no-match | error
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        await loadFaceApiModels();
        const { data } = await api.get('/face/descriptors');
        entriesRef.current = data.entries;
        if (cancelled) return;
        streamRef.current = await startCamera(videoRef.current);
        setPhase('scanning');
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err?.name === 'NotAllowedError'
            ? 'Se denegó el permiso de la cámara. Actívelo en la configuración del navegador y recargue esta ventana.'
            : 'No fue posible iniciar la cámara o el motor de reconocimiento facial.'
        );
        setPhase('error');
      }
    }
    init();

    const refreshEntries = setInterval(() => {
      api.get('/face/descriptors').then(({ data }) => {
        entriesRef.current = data.entries;
      }).catch(() => {});
    }, ENTRIES_REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(refreshEntries);
      clearTimeout(scanTimerRef.current);
      stopCamera(streamRef.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'scanning') return;

    let cancelled = false;
    async function scanLoop() {
      if (cancelled || busyRef.current) return;
      busyRef.current = true;
      try {
        const video = videoRef.current;
        if (video && video.readyState >= 2) {
          const descriptor = await captureFaceDescriptor(video);
          if (descriptor && entriesRef.current.length > 0) {
            const match = findBestMatch(descriptor, entriesRef.current);
            if (match) {
              const key = `${match.entry.kind}:${match.entry.id}`;
              const lastSeenAt = recentlyRecognizedRef.current.get(key);
              const now = Date.now();
              if (lastSeenAt && now - lastSeenAt < RECOGNITION_COOLDOWN_MS) {
                // Ya se validó su ingreso hace menos de 5 minutos: se ignora en
                // silencio (ni se muestra ni se vuelve a registrar) y se sigue escaneando.
                busyRef.current = false;
                if (!cancelled) scanTimerRef.current = setTimeout(scanLoop, SCAN_INTERVAL_MS);
                return;
              }
              recentlyRecognizedRef.current.set(key, now);
              await handleMatch(match.entry);
              busyRef.current = false;
              return;
            }
            if (!cancelled) {
              setPhase('no-match');
              setTimeout(() => !cancelled && setPhase('scanning'), NO_MATCH_DISPLAY_MS);
              busyRef.current = false;
              return;
            }
          }
        }
      } catch {
        // se ignora un fallo puntual de detección; el loop reintenta en el próximo ciclo
      }
      busyRef.current = false;
      if (!cancelled) scanTimerRef.current = setTimeout(scanLoop, SCAN_INTERVAL_MS);
    }
    scanTimerRef.current = setTimeout(scanLoop, SCAN_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearTimeout(scanTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const handleMatch = async (entry) => {
    try {
      const { data } = await api.post('/face/checkin', { kind: entry.kind, id: entry.id });
      setResult({ ...data.matched, attendance: data.attendance });
    } catch {
      setResult({ kind: entry.kind, id: entry.id, firstName: entry.firstName, lastName: entry.lastName, photo: entry.photo, role: entry.role });
    }
    setPhase('matched');
    setTimeout(() => setPhase('scanning'), MATCH_DISPLAY_MS);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-4 text-white">
      <h1 className="mb-3 text-lg font-bold text-indigo-300">🏋️ GymManager Pro — Control de ingreso</h1>

      <div className="relative h-80 w-full max-w-sm overflow-hidden rounded-xl border-4 border-slate-800 bg-black">
        <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />

        {phase === 'loading' && (
          <Overlay>
            <p className="text-sm text-slate-200">Cargando motor de reconocimiento facial…</p>
          </Overlay>
        )}

        {phase === 'error' && (
          <Overlay tone="red">
            <p className="text-sm text-red-200">{errorMsg}</p>
          </Overlay>
        )}

        {phase === 'scanning' && (
          <div className="absolute inset-x-0 bottom-0 bg-black/60 px-3 py-2 text-center text-sm text-slate-200">
            🔎 Buscando rostro…
          </div>
        )}

        {phase === 'no-match' && (
          <Overlay tone="amber">
            <p className="text-3xl">🤔</p>
            <p className="text-sm text-amber-200">Rostro no reconocido</p>
          </Overlay>
        )}

        {phase === 'matched' && result && (
          <Overlay tone="green">
            <p className="text-5xl">✅</p>
            <p className="mt-2 text-xl font-bold">¡Bienvenido, {result.firstName}!</p>
            <div className="mt-3 flex items-center gap-3">
              <div className="h-14 w-14 overflow-hidden rounded-full border-2 border-white bg-slate-700">
                {result.photo ? (
                  <img src={result.photo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-lg">{result.firstName?.[0]}</div>
                )}
              </div>
              <div className="text-left text-sm">
                <p className="font-semibold">{result.firstName} {result.lastName}</p>
                <p className="text-emerald-200">{ROLES[result.role] || result.role}</p>
              </div>
            </div>
            {result.attendance && (
              <p className="mt-2 text-xs text-emerald-200">
                {result.attendance.newToday ? 'Asistencia registrada. ' : ''}
                🔥 Racha: {result.attendance.streak.current} día(s)
              </p>
            )}
          </Overlay>
        )}
      </div>

      <p className="mt-4 max-w-sm text-center text-xs text-slate-500">
        Esta ventana debe permanecer abierta mientras la sesión esté activa. Valida el ingreso de personal y clientes
        mediante reconocimiento facial.
      </p>
    </div>
  );
}

function Overlay({ children, tone = 'slate' }) {
  const bg = { slate: 'bg-black/70', red: 'bg-red-950/80', amber: 'bg-amber-950/80', green: 'bg-emerald-950/85' }[tone];
  return (
    <div className={`absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center ${bg}`}>
      {children}
    </div>
  );
}
