import { useCallback, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import Modal from './Modal';

// Relaciones de aspecto más comunes ofrecidas al recortar cualquier imagen de la
// aplicación (perfiles, blog, cronograma, productos, etc.).
const ASPECT_OPTIONS = [
  { label: '1:1 Cuadrado', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '3:4', value: 3 / 4 },
  { label: '16:9', value: 16 / 9 },
  { label: '9:16', value: 9 / 16 },
];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function getCroppedImage(imageSrc, cropPixels, maxOutput = 900) {
  const img = await loadImage(imageSrc);
  const scale = Math.min(1, maxOutput / Math.max(cropPixels.width, cropPixels.height));
  const outW = Math.max(1, Math.round(cropPixels.width * scale));
  const outH = Math.max(1, Math.round(cropPixels.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, cropPixels.x, cropPixels.y, cropPixels.width, cropPixels.height, 0, 0, outW, outH);
  return canvas.toDataURL('image/jpeg', 0.88);
}

// Selector universal de imagen con recorte y elección de relación de aspecto, usado en
// todos los módulos que suben una foto/imagen (perfiles, clientes, blog, cronograma,
// productos). Reemplaza al antiguo PhotoInput (recorte cuadrado fijo).
export default function ImageUploader({ value, onChange, label = 'foto', round = false, defaultAspect = 1, compact = false }) {
  const inputRef = useRef(null);
  const [rawImage, setRawImage] = useState(null);
  const [cropping, setCropping] = useState(false);
  const [aspect, setAspect] = useState(defaultAspect);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [busy, setBusy] = useState(false);
  // Un archivo dañado o que el navegador no sabe decodificar hacía fallar la promesa sin
  // que nadie la atrapara: la consola mostraba el error y la interfaz se quedaba callada.
  const [error, setError] = useState('');

  const onFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setRawImage(dataUrl);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setAspect(defaultAspect);
      setCropping(true);
    } catch {
      setError('No fue posible leer el archivo seleccionado. Elija una imagen válida.');
    }
  };

  const onCropComplete = useCallback((_area, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const apply = async () => {
    if (!croppedAreaPixels) return;
    setBusy(true);
    setError('');
    try {
      const dataUrl = await getCroppedImage(rawImage, croppedAreaPixels);
      onChange(dataUrl);
      setCropping(false);
      setRawImage(null);
    } catch {
      setError('No fue posible procesar la imagen. Intente con otro archivo.');
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    setCropping(false);
    setRawImage(null);
    setError('');
  };

  const boxSize = compact ? 'h-10 w-10' : 'h-20 w-20';

  return (
    <div className="flex items-center gap-3">
      <div className={`${boxSize} shrink-0 overflow-hidden bg-slate-100 ${round ? 'rounded-full' : 'rounded-md'}`}>
        {value ? (
          <img src={value} alt={label} className="h-full w-full object-cover" />
        ) : (
          <div className={`flex h-full w-full items-center justify-center text-slate-400 ${compact ? 'text-sm' : 'text-2xl'}`}>?</div>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`rounded-md border border-slate-300 font-medium text-slate-700 hover:bg-slate-50 ${compact ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'}`}
        >
          {value ? 'Cambiar' : 'Agregar'}
        </button>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="text-xs text-red-500 hover:underline">
            Quitar
          </button>
        )}
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFileSelected} />
        {error && !cropping && <p className="text-xs text-red-600">{error}</p>}
      </div>

      {cropping && (
        <Modal title={`Recortar ${label}`} onClose={cancel} width="max-w-lg">
          <div className="space-y-4">
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Relación de aspecto</p>
              <div className="flex flex-wrap gap-2">
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setAspect(opt.value)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      aspect === opt.value ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative h-72 w-full overflow-hidden rounded-md bg-slate-900">
              <Cropper
                image={rawImage}
                crop={crop}
                zoom={zoom}
                aspect={aspect}
                cropShape={round ? 'round' : 'rect'}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-600">
              Zoom
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1"
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={cancel} className="btn-secondary">Cancelar</button>
              <button type="button" onClick={apply} disabled={busy} className="btn-primary">
                {busy ? 'Aplicando…' : 'Aplicar recorte'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
