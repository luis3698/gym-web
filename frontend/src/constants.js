export const ROLES = {
  ADMIN: 'Administrador',
  CAJA: 'Caja',
  ENTRENADOR: 'Entrenador',
  CLIENTE: 'Cliente',
};

// Roles asignables al crear/editar personal del sistema (excluye Cliente, que se
// crea desde "Registro de usuarios" con su propio flujo de portal).
export const STAFF_ROLES = {
  ADMIN: 'Administrador',
  CAJA: 'Caja',
  ENTRENADOR: 'Entrenador',
};

export const DAYS_OF_WEEK = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export const SCHEDULE_CATEGORIES = [
  'Entrenamiento funcional',
  'Zumba',
  'Bailoterapia',
  'Caminata',
  'Ruta de running',
  'Yoga',
  'Otro',
];

export const DURATIONS = {
  DAY_1: '1 día',
  DAY_7: '7 días',
  DAY_15: '15 días',
  MONTH: 'Por mes',
};

export const PAYMENT_METHODS = {
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
};

export const BLOOD_TYPES = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

// Misma política que valida el backend (backend/src/utils.js): mínimo 8 caracteres, una
// mayúscula, una minúscula, un número y un carácter especial. Se replica aquí para
// avisar antes de enviar el formulario, no para reemplazar la validación del servidor.
export const PASSWORD_POLICY_TEXT =
  'La contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.';

const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export function isStrongPassword(pw) {
  return typeof pw === 'string' && PASSWORD_RE.test(pw);
}

export const SEX_OPTIONS = ['Masculino', 'Femenino', 'Otro'];

// Registro de actividad: etiquetas legibles para cada tipo de acción auditada.
export const ACTION_LABELS = {
  LOGIN_SUCCESS: 'Inicio de sesión exitoso',
  LOGIN_FAILED: 'Intento de inicio de sesión fallido',
  LOGOUT: 'Cierre de sesión',
  PROFILE_UPDATED: 'Perfil actualizado',
  PASSWORD_CHANGED: 'Contraseña cambiada',
  USER_CREATED: 'Usuario creado',
  USER_UPDATED: 'Usuario editado',
  USER_DELETED: 'Usuario eliminado',
  USER_DELETE_FAILED: 'Intento fallido de eliminar usuario',
  TARIFFS_UPDATED: 'Tarifas de inscripción actualizadas',
  SERVICE_CREATED: 'Servicio complementario creado',
  SERVICE_UPDATED: 'Servicio complementario editado',
  SERVICE_DELETED: 'Servicio complementario eliminado',
  CLIENT_CREATED: 'Cliente registrado',
  CLIENT_UPDATED: 'Cliente editado',
  CLIENT_DELETED: 'Cliente eliminado',
  CLIENT_DELETE_FAILED: 'Intento fallido de eliminar cliente',
  MEMBERSHIP_CREATED: 'Inscripción de gimnasio registrada',
  MEMBERSHIP_CANCELLED: 'Inscripción de gimnasio cancelada',
  PRODUCT_CREATED: 'Producto creado',
  PRODUCT_UPDATED: 'Producto editado',
  PRODUCT_DELETED: 'Producto eliminado',
  SALE_CREATED: 'Venta registrada',
  CLIENT_FACEID_UPDATED: 'FaceID de cliente actualizado',
  FACE_RECOGNIZED: 'Ingreso validado por reconocimiento facial',
  BLOG_POST_CREATED: 'Publicación creada',
  BLOG_POST_UPDATED: 'Publicación editada',
  BLOG_POST_DELETED: 'Publicación eliminada',
  SCHEDULE_EVENT_CREATED: 'Actividad de cronograma creada',
  SCHEDULE_EVENT_UPDATED: 'Actividad de cronograma editada',
  SCHEDULE_EVENT_DELETED: 'Actividad de cronograma eliminada',
};
