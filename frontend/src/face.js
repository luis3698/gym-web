const MODEL_URL = '/models';

// face-api.js real, corriendo 100% en el navegador (TensorFlow.js). Los pesos de los
// modelos se sirven como archivos estáticos desde /public/models.
//
// La librería se carga con import() dinámico, no con un import estático: pesa ~1,4 MB
// y solo hace falta en la ventana de reconocimiento y en la captura de FaceID. Con el
// import estático entraba en el bundle principal y todos —incluido el portal del
// cliente y la pantalla de login— la descargaban sin usarla nunca.
let faceapiPromise = null;

function loadFaceApi() {
  if (!faceapiPromise) {
    faceapiPromise = import('face-api.js');
  }
  return faceapiPromise;
}

let modelsPromise = null;
let detectorOptions = null;

export function loadFaceApiModels() {
  if (!modelsPromise) {
    modelsPromise = loadFaceApi()
      .then(async (faceapi) => {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        detectorOptions = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
        return faceapi;
      })
      .catch((err) => {
        // Sin este reinicio, un fallo puntual de red dejaba la promesa rechazada en
        // caché y "Activar cámara" quedaba deshabilitado para siempre hasta recargar.
        modelsPromise = null;
        throw err;
      });
  }
  return modelsPromise;
}

// Umbral de distancia euclidiana entre descriptores para considerarlos la misma
// persona. 0.6 es el valor estándar recomendado por face-api.js.
export const MATCH_THRESHOLD = 0.6;

export async function detectFace(mediaElement) {
  const faceapi = await loadFaceApiModels();
  return faceapi
    .detectSingleFace(mediaElement, detectorOptions)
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

// Distancia euclidiana entre dos descriptores. Se implementa aquí en vez de usar la
// utilidad de face-api.js para poder comparar sin esperar a que la librería cargue, y
// para poder descartar entradas con longitud distinta (un descriptor corrupto daría
// una distancia sin sentido en lugar de fallar).
export function euclideanDistance(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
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
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error('Cámara no disponible en este navegador.'), { name: 'NotFoundError' });
  }
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 }, audio: false });
  videoEl.srcObject = stream;
  await videoEl.play();
  return stream;
}

export function stopCamera(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}
