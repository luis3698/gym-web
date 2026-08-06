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
  const recentlyRecognizedRef = useRef(new Map()); // `${kind}:${id}` -> timestamp del último ingreso validado
  // Instante hasta el que el bucle no debe escanear, porque hay un resultado en
  // pantalla. Es un ref y no estado a propósito: el bucle vive en un único efecto que
  // no se reinicia con cada cambio de fase (antes cada setPhase lo desmontaba y
  // cancelaba el temporizador que debía devolverlo a "escaneando", dejando la ventana
  // congelada para siempre en "Rostro no reconocido").
  const pausedUntilRef = useRef(0);

  const [ready, setReady] = useState(false); // cámara y modelos operativos
  const [phase, setPhase] = useState('loading'); // loading | scanning | matched | no-match | error
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);
  const [enrolledCount, setEnrolledCount] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        await loadFaceApiModels();
        const { data } = await api.get('/face/descriptors');
        if (cancelled) return;
        entriesRef.current = data.entries;
        setEnrolledCount(data.entries.length);
        const stream = await startCamera(videoRef.current);
        // Si el componente se desmontó mientras se pedía la cámara (o en el doble
        // montaje de StrictMode en desarrollo), hay que apagar este stream: si no, la
        // cámara queda encendida sin nadie que la libere.
        if (cancelled) {
          stopCamera(stream);
          return;
        }
        streamRef.current = stream;
        setPhase('scanning');
        setReady(true);
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err?.name === 'NotAllowedError' || err?.name === 'NotFoundError'
            ? 'No se pudo usar la cámara: revise que esté conectada y que el navegador tenga permiso para este sitio, y recargue esta ventana.'
            : 'No fue posible iniciar la cámara o el motor de reconocimiento facial.'
        );
        setPhase('error');
      }
    }
    init();

    const refreshEntries = setInterval(() => {
      api
        .get('/face/descriptors')
        .then(({ data }) => {
          entriesRef.current = data.entries;
          setEnrolledCount(data.entries.length);
        })
        .catch(() => {});
    }, ENTRIES_REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(refreshEntries);
      stopCamera(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // Un único bucle de escaneo mientras la cámara esté lista. Las pausas para mostrar
  // un resultado se manejan dentro del propio bucle (pausedUntilRef), nunca
  // desmontándolo, para que siempre exista alguien que lo reanude.
  useEffect(() => {
    if (!ready) return undefined;

    let cancelled = false;
    let timer = null;

    const schedule = (ms) => {
      if (!cancelled) timer = setTimeout(tick, ms);
    };

    async function tick() {
      if (cancelled) return;

      const waitLeft = pausedUntilRef.current - Date.now();
      if (waitLeft > 0) {
        schedule(waitLeft);
        return;
      }
      setPhase('scanning');

      try {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && entriesRef.current.length > 0) {
          const descriptor = await captureFaceDescriptor(video);
          if (cancelled) return;

          if (descriptor) {
            const match = findBestMatch(descriptor, entriesRef.current);
            if (match) {
              const key = `${match.entry.kind}:${match.entry.id}`;
              const lastSeenAt = recentlyRecognizedRef.current.get(key);
              // Ya se validó su ingreso hace menos de 5 minutos: se ignora en silencio
              // (ni se muestra ni se vuelve a registrar) y se sigue escaneando.
              if (!lastSeenAt || Date.now() - lastSeenAt >= RECOGNITION_COOLDOWN_MS) {
                const confirmed = await handleMatch(match.entry);
                if (cancelled) return;
                // El cooldown solo se aplica si el servidor confirmó el ingreso; si la
                // petición falló, se reintenta pronto en vez de bloquear a la persona
                // durante cinco minutos sin haber registrado nada.
                if (confirmed) recentlyRecognizedRef.current.set(key, Date.now());
                pausedUntilRef.current = Date.now() + MATCH_DISPLAY_MS;
                schedule(MATCH_DISPLAY_MS);
                return;
              }
            } else {
              setPhase('no-match');
              pausedUntilRef.current = Date.now() + NO_MATCH_DISPLAY_MS;
              schedule(NO_MATCH_DISPLAY_MS);
              return;
            }
          }
        }
      } catch {
        // se ignora un fallo puntual de detección; el bucle reintenta en el próximo ciclo
      }
      schedule(SCAN_INTERVAL_MS);
    }

    schedule(SCAN_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Purga las marcas de cooldown ya vencidas: la ventana permanece abierta durante
  // toda la jornada y el mapa crecería sin límite con cada persona reconocida.
  useEffect(() => {
    const cleanup = setInterval(() => {
      const limit = Date.now() - RECOGNITION_COOLDOWN_MS;
      for (const [key, seenAt] of recentlyRecognizedRef.current) {
        if (seenAt < limit) recentlyRecognizedRef.current.delete(key);
      }
    }, RECOGNITION_COOLDOWN_MS);
    return () => clearInterval(cleanup);
  }, []);

  // Devuelve true si el servidor confirmó la identificación (y registró la asistencia).
  const handleMatch = async (entry) => {
    try {
      const { data } = await api.post('/face/checkin', { kind: entry.kind, id: entry.id });
      setResult({ ...data.matched, attendance: data.attendance });
      setPhase('matched');
      return true;
    } catch {
      setResult({
        kind: entry.kind,
        id: entry.id,
        firstName: entry.firstName,
        lastName: entry.lastName,
        photo: entry.photo,
        role: entry.role,
        offline: true,
      });
      setPhase('matched');
      return false;
    }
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
            {result.offline && (
              <p className="mt-2 text-xs text-amber-200">
                Sin conexión con el servidor: no se pudo registrar la asistencia.
              </p>
            )}
          </Overlay>
        )}
      </div>

      {ready && enrolledCount === 0 && (
        <p className="mt-3 max-w-sm rounded-md border border-amber-700 bg-amber-950/60 px-3 py-2 text-center text-xs text-amber-200">
          No hay ningún rostro registrado todavía. Registre clientes desde "Registro de usuarios" para poder validar
          ingresos.
        </p>
      )}

      <p className="mt-4 max-w-sm text-center text-xs text-slate-500">
        Esta ventana debe permanecer abierta mientras la sesión esté activa. Valida el ingreso de personal y clientes
        mediante reconocimiento facial.
        {enrolledCount > 0 && ` · ${enrolledCount} rostro(s) registrado(s).`}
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
