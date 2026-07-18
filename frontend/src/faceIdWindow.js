// Ventana emergente real (popup) de reconocimiento facial: se abre en blanco de forma
// SÍNCRONA dentro del gesto de clic en "Iniciar sesión" (para que el navegador no la
// bloquee) y solo después, cuando el login asíncrono confirma un rol de personal, se
// navega hacia /faceid-monitor. Si el usuario la cierra, no puede reabrirse sola —los
// navegadores no lo permiten—, por eso existe `openOrFocusFaceIdMonitor` para
// reabrirla manualmente desde un botón en la barra superior. Al cerrar sesión, la
// ventana se cierra automáticamente (`closeFaceIdMonitor`) para no dejarla corriendo
// en segundo plano consumiendo cámara/CPU sin una sesión activa que la respalde.
const WINDOW_NAME = 'gymmanager_faceid_monitor';
const WINDOW_FEATURES = 'width=420,height=700,resizable=yes,noopener=no';

// Referencia módulo-nivel: sobrevive a re-renders de React y es lo único que permite
// cerrar la ventana más tarde, ya que un objeto Window no se puede guardar de forma
// fiable en el estado de un componente entre navegaciones.
let monitorWindowRef = null;

export function openBlankFaceIdWindow() {
  try {
    monitorWindowRef = window.open('', WINDOW_NAME, WINDOW_FEATURES);
    return monitorWindowRef;
  } catch {
    return null;
  }
}

export function navigateFaceIdWindow(win) {
  if (!win || win.closed) return false;
  win.location = `${window.location.origin}/faceid-monitor`;
  win.focus();
  monitorWindowRef = win;
  return true;
}

export function openOrFocusFaceIdMonitor() {
  const win = window.open(`${window.location.origin}/faceid-monitor`, WINDOW_NAME, WINDOW_FEATURES);
  win?.focus();
  monitorWindowRef = win;
  return win;
}

export function closeFaceIdMonitor() {
  try {
    if (monitorWindowRef && !monitorWindowRef.closed) {
      monitorWindowRef.close();
    }
  } catch {
    // la ventana puede pertenecer a otro origen tras la navegación; se ignora
  } finally {
    monitorWindowRef = null;
  }
}
