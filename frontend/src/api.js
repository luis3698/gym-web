import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

// Evento interno que AuthContext escucha para cerrar la sesión en el cliente cuando el
// servidor responde 401: sin esto, al vencer el JWT (8 horas) la app seguía mostrando
// las pantallas con el usuario "logueado" y cada acción fallaba con un error suelto,
// sin llevar de vuelta al login.
export const SESSION_EXPIRED_EVENT = 'gymmanager:session-expired';

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Solo el middleware de autenticación marca `sessionExpired`. No basta con mirar el
    // 401: el login responde 401 con "usuario o contraseña incorrectos", y las acciones
    // que piden reconfirmar la contraseña (eliminar un registro, cambiar la contraseña
    // propia) también responden 401 cuando esa contraseña es incorrecta. Cerrando la
    // sesión ante cualquier 401, escribir mal la contraseña en un cuadro de confirmación
    // expulsaba al usuario al login y cerraba la ventana de FaceID.
    if (error?.response?.data?.sessionExpired) {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  }
);

export default api;

export function errorMessage(err, fallback = 'Ocurrió un error inesperado.') {
  // Petición cancelada (p. ej. una búsqueda que se reemplaza por otra): no es un error
  // que deba mostrarse al usuario.
  if (err?.code === 'ERR_CANCELED') return '';
  const serverError = err?.response?.data?.error;
  if (serverError) return serverError;
  // Sin respuesta = el navegador nunca llegó al servidor (API caída, sin red, proxy
  // mal configurado). El mensaje genérico no ayudaba a diagnosticarlo.
  if (err?.request && !err?.response) {
    return 'No se pudo conectar con el servidor. Verifique que el backend esté corriendo en el puerto 4000.';
  }
  return fallback;
}
