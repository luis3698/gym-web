import * as faceapi from 'face-api.js';

const MODEL_URL = '/models';

// face-api.js real, corriendo 100% en el navegador (TensorFlow.js). Los pesos de los
// modelos se sirven como archivos estáticos desde /public/models (ver PROGRESS.md,
// sección "FaceID"). Se cargan una sola vez y se reutilizan en toda la app.
let modelsPromise = null;

export function loadFaceApiModels() {
  if (!modelsPromise) {
    modelsPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
  }
  return modelsPromise;
}

const DETECTOR_OPTIONS = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });

// Umbral de distancia euclidiana entre descriptores para considerarlos la misma
// persona. 0.6 es el valor estándar recomendado por face-api.js.
export const MATCH_THRESHOLD = 0.6;

export async function detectFace(mediaElement) {
  return faceapi
    .detectSingleFace(mediaElement, DETECTOR_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();
}

// Devuelve el descriptor (Array de 128 números) de la cara detectada en el elemento
// de video/imagen dado, o null si no se detectó ningún rostro.
export async function captureFaceDescriptor(mediaElement) {
  const result = await detectFace(mediaElement);
  if (!result) return null;
  return Array.from(result.descriptor);
}

export function euclideanDistance(a, b) {
  return faceapi.euclideanDistance(a, b);
}

// Compara un descriptor recién capturado contra una lista de personas enroladas
// ({ descriptor, ... }) y devuelve la mejor coincidencia si está por debajo del umbral.
export function findBestMatch(descriptor, entries) {
  let best = null;
  let bestDistance = Infinity;
  for (const entry of entries) {
    const distance = euclideanDistance(descriptor, entry.descriptor);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = entry;
    }
  }
  if (best && bestDistance <= MATCH_THRESHOLD) {
    return { entry: best, distance: bestDistance };
  }
  return null;
}

export async function startCamera(videoEl) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 }, audio: false });
  videoEl.srcObject = stream;
  await videoEl.play();
  return stream;
}

export function stopCamera(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}
