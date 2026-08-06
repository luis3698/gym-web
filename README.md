# 🏋️ GymManager Pro

Sistema integral de gestión de gimnasio: control de usuarios del sistema (personal),
registro de clientes, inscripciones y mensualidades, venta de productos, reconocimiento
facial (FaceID) para el control de acceso, portal para clientes con rachas de asistencia,
blog de novedades y cronograma de actividades.

Aplicación full-stack: **backend en Node.js/Express + Prisma + SQLite** y **frontend en
React + Vite + Tailwind CSS**, pensada para correr localmente sin depender de servicios
externos (base de datos en un archivo local, reconocimiento facial 100% en el navegador).

© 2026 Luis Mancilla. Todos los derechos reservados — ver [LICENSE](LICENSE).

## Tabla de contenido

- [Características](#características)
- [Stack tecnológico](#stack-tecnológico)
- [Requisitos previos](#requisitos-previos)
- [Instalación paso a paso](#instalación-paso-a-paso)
  - [1. Clonar el repositorio](#1-clonar-el-repositorio)
  - [2. Configurar y ejecutar el backend](#2-configurar-y-ejecutar-el-backend)
  - [3. Configurar y ejecutar el frontend](#3-configurar-y-ejecutar-el-frontend)
  - [4. Iniciar sesión](#4-iniciar-sesión)
- [Usuario administrador por defecto](#usuario-administrador-por-defecto)
- [Variables de entorno](#variables-de-entorno)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Roles del sistema](#roles-del-sistema)
- [Módulos principales](#módulos-principales)
- [FaceID (reconocimiento facial)](#faceid-reconocimiento-facial)
- [Scripts disponibles](#scripts-disponibles)
- [Solución de problemas](#solución-de-problemas)

## Características

- **Autenticación** con bloqueo tras intentos fallidos, para personal (usuario/contraseña)
  y para clientes con portal propio (correo/contraseña).
- **Gestión de personal**: crear, editar, eliminar usuarios del sistema (Administrador,
  Caja, Entrenador), con foto y recorte de imagen configurable.
- **Registro de clientes**: alta, búsqueda, filtros, edición, eliminación (con
  confirmación por contraseña), enrolamiento de FaceID obligatorio.
- **Inscripción de gimnasio**: mensualidades por día/semana/quincena/mes, servicios
  complementarios, cálculo automático de vigencia, cancelación de inscripciones, recibo
  imprimible y descargable en PDF.
- **Venta de productos**: catálogo con imágenes, carrito, autocompletado de comprador,
  control de stock, recibo con número, subtotal, impuestos y total, imprimible y en PDF.
- **Tarifas configurables** de inscripción y servicios complementarios.
- **Panel de administración (dashboard)** con indicadores (KPIs) y gráficas de usuarios e
  ingresos por mes.
- **Registro de actividad (auditoría)**: historial de acciones del sistema con filtros por
  rol/usuario/fecha y exportación a PDF.
- **FaceID**: reconocimiento facial en tiempo real desde una ventana dedicada que se abre
  al iniciar sesión el personal, con control de asistencia y cooldown de 5 minutos por
  persona reconocida.
- **Portal del cliente**: panel de inicio personalizado con racha de asistencia (estilo
  "streak"), gráfico de asistencia estilo GitHub, estado de su inscripción, edición de
  perfil, blog de novedades y cronograma de actividades del gimnasio.
- **Blog y cronograma administrables** por el personal, visibles para los clientes.
- **Recorte de imágenes con relación de aspecto** (1:1, 4:3, 3:4, 16:9, 9:16) disponible en
  todos los módulos que suben una foto.

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Backend | Node.js, Express, Prisma ORM, SQLite |
| Autenticación | JWT (cookie httpOnly) + bcrypt |
| Frontend | React 19, Vite, React Router, Tailwind CSS |
| Gráficas | Recharts |
| Reconocimiento facial | face-api.js (TensorFlow.js, corre en el navegador) |
| Recorte de imágenes | react-easy-crop |
| Generación de PDF | jsPDF + jspdf-autotable |

## Requisitos previos

- **Node.js 18 o superior** (probado con Node 24) — incluye `npm`.
- Un navegador moderno (Chrome, Edge o Firefox) con **cámara web** si se quiere probar el
  módulo de FaceID.
- No se necesita instalar ningún motor de base de datos: SQLite es un archivo local que se
  crea automáticamente.

## Instalación paso a paso

### 1. Clonar el repositorio

```bash
git clone https://github.com/<tu-usuario>/gymmanager-pro.git
cd gymmanager-pro
```

### 2. Configurar y ejecutar el backend

```bash
cd backend
npm install

# Crea el archivo de variables de entorno a partir del ejemplo
cp .env.example .env        # en Windows (PowerShell): copy .env.example .env
```

Abre `backend/.env` y reemplaza `JWT_SECRET` por una cadena aleatoria propia (se usa para
firmar las sesiones). **Es obligatorio**: el servidor se niega a arrancar si la variable
falta o si conserva el valor de ejemplo, porque cualquiera que conozca ese valor podría
falsificar una sesión de administrador. Genera la tuya con:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Con las variables listas, crea la base de datos y los datos iniciales:

```bash
npx prisma migrate deploy   # crea backend/prisma/dev.db y aplica el esquema
npm run seed                # crea el usuario Admin y datos de ejemplo
npm run dev                 # inicia la API en http://localhost:4000
```

Deja esta terminal abierta (el servidor debe seguir corriendo).

### 3. Configurar y ejecutar el frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev                 # inicia la app en http://localhost:5173
```

El frontend usa un proxy interno (`vite.config.js`) que redirige `/api` hacia
`http://localhost:4000`, así que no hace falta configurar variables de entorno adicionales
en el frontend para desarrollo local.

### 4. Iniciar sesión

Abre [http://localhost:5173](http://localhost:5173) en el navegador e inicia sesión con el
[usuario administrador por defecto](#usuario-administrador-por-defecto).

## Usuario administrador por defecto

Creado automáticamente por `npm run seed`:

| Campo | Valor |
|---|---|
| Usuario | `Admin` |
| Contraseña | `Admin.123` |

> ⚠️ Cambia esta contraseña (o crea un nuevo administrador y elimina este) antes de usar el
> sistema en un entorno real. La política de contraseñas exige mínimo 8 caracteres, una
> mayúscula, una minúscula, un número y un carácter especial.

El seed también crea un **cliente de demostración** con una mensualidad activa y unos días
de asistencia de ejemplo, para poder ver el portal de cliente funcionando de inmediato:

| Campo | Valor |
|---|---|
| Correo | `cliente.demo@gymmanagerpro.local` |
| Contraseña | `1000000001` (su número de documento) |

## Variables de entorno

Definidas en `backend/.env` (ver `backend/.env.example`):

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `DATABASE_URL` | Ruta del archivo SQLite | `file:./dev.db` |
| `JWT_SECRET` | Clave para firmar los tokens de sesión — **obligatoria**, el servidor no arranca sin ella ni con el valor de ejemplo | *(debes generar la tuya)* |
| `PORT` | Puerto donde corre la API | `4000` |
| `CORS_ORIGIN` | Origen permitido para CORS | `http://localhost:5173` |
| `NODE_ENV` | Con `production`, la cookie de sesión se marca como `secure` (requiere HTTPS) | *(sin definir)* |

## Estructura del proyecto

```
gymmanager-pro/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # modelo de datos completo
│   │   ├── migrations/        # historial de migraciones
│   │   └── seed.js            # datos iniciales (admin, tarifas, productos, etc.)
│   └── src/
│       ├── index.js           # punto de entrada del servidor Express
│       ├── db.js               # cliente de Prisma
│       ├── middleware/auth.js # autenticación y autorización
│       ├── attendance.js      # lógica de asistencia y rachas
│       ├── utils.js           # validaciones y utilidades compartidas
│       └── routes/            # un archivo por módulo (auth, users, clients, ...)
├── frontend/
│   ├── public/models/         # pesos del modelo de face-api.js (FaceID)
│   └── src/
│       ├── pages/             # una página por ruta/módulo
│       ├── components/        # modales y componentes reutilizables
│       ├── AuthContext.jsx    # sesión y autenticación en el cliente
│       ├── api.js             # cliente HTTP (axios)
│       ├── face.js            # utilidades de captura/comparación facial
│       └── faceIdWindow.js    # apertura/cierre de la ventana de reconocimiento
└── README.md
```

## Roles del sistema

| Rol | Acceso |
|---|---|
| **Administrador** | Todos los módulos, incluida administración de usuarios y tarifas. |
| **Caja** | Inicio, registro de clientes, inscripciones, ventas, blog/cronograma (administración). |
| **Entrenador** | Inicio, blog/cronograma (administración). |
| **Cliente** | Portal propio: inicio personalizado, información general (blog) y cronograma, en modo lectura. |

## Módulos principales

| Módulo | Descripción |
|---|---|
| Inicio | Dashboard administrativo (personal) o panel personalizado con racha de asistencia (cliente). |
| Registro de usuarios | CRUD de clientes del gimnasio, con FaceID obligatorio. |
| Inscripción de gym | Venta y gestión de mensualidades, servicios complementarios, recibo. |
| Venta de productos | Catálogo, carrito, checkout, recibo, control de stock. |
| Información general | Blog de novedades (administración para el personal, lectura para clientes). |
| Cronograma de actividades | Programación semanal de clases (administración para el personal, lectura para clientes). |
| Registro de actividad | Auditoría de acciones del sistema (solo Administrador). |
| Menú de usuario | Editar perfil, cambiar contraseña, crear/administrar usuarios y tarifas (personal); editar perfil (cliente). |

## FaceID (reconocimiento facial)

- El reconocimiento corre **enteramente en el navegador** con `face-api.js`; no se envía
  ninguna imagen a un servidor externo.
- Al iniciar sesión el personal, se abre automáticamente una **ventana emergente**
  independiente que muestra la cámara en vivo y valida el ingreso de clientes y personal
  comparando su rostro contra los descriptores faciales registrados. El navegador pedirá
  permiso de cámara la primera vez.
- Si el navegador bloquea la ventana emergente, puedes reabrirla manualmente con el botón
  **"🎥 Reconocimiento facial"** en la barra superior.
- El registro de FaceID es **obligatorio al crear un cliente** (se usa para el control de
  acceso) y **opcional para el personal** (se captura, si se desea, desde "Crear nuevo
  usuario" en el menú de usuario).
- Una vez validado el ingreso de una persona, no se le vuelve a procesar durante 5 minutos,
  para evitar registros duplicados.

## Scripts disponibles

**Backend** (`cd backend`):

| Comando | Descripción |
|---|---|
| `npm run dev` / `npm start` | Inicia la API. |
| `npm run seed` | Crea el usuario administrador y datos de ejemplo (idempotente). |
| `npx prisma migrate deploy` | Aplica las migraciones pendientes a la base de datos. |
| `npx prisma studio` | Explorador visual de la base de datos (opcional). |

**Frontend** (`cd frontend`):

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia el servidor de desarrollo de Vite. |
| `npm run build` | Genera el build de producción en `frontend/dist`. |
| `npm run preview` | Sirve el build de producción localmente. |

## Solución de problemas

- **"No se puede eliminar: el registro tiene información relacionada"**: el cliente tiene
  una inscripción, venta o historial de asistencia asociado. Cancela primero la inscripción
  vigente desde "Inscripción de gym" (botón "Cancelar inscripción" en su tarjeta); el
  historial de asistencia se limpia automáticamente al eliminar el cliente.
- **La ventana de FaceID no abre**: revisa que el navegador no esté bloqueando ventanas
  emergentes para `localhost:5173`, o ábrela manualmente con el botón "🎥 Reconocimiento
  facial" en la barra superior.
- **Error de permiso de cámara**: el navegador debe tener permiso de cámara concedido para
  el sitio; revísalo en la configuración del navegador y recarga la página.
- **Puerto ocupado**: si el `4000` o el `5173` ya están en uso, cambia `PORT` en
  `backend/.env` (y ajusta el proxy en `frontend/vite.config.js` si cambias el del backend).
  El backend detecta el puerto ocupado y lo indica en la consola al arrancar.
- **El backend no arranca y muestra "Falta configurar JWT_SECRET"**: genera una clave
  propia con el comando de la sección [Variables de entorno](#variables-de-entorno) y
  pégala en `backend/.env`. Al cambiarla, las sesiones abiertas dejan de ser válidas y hay
  que volver a iniciar sesión.
- **La sesión se cierra sola y vuelve al login**: los tokens duran 8 horas; al vencer, la
  aplicación cierra la sesión y redirige al login automáticamente.

## Licencia

© 2026 Luis Mancilla. Todos los derechos reservados.

Este software es de código propietario: no está autorizado su uso, copia, distribución ni
modificación sin permiso previo y por escrito del autor. Ver el archivo [LICENSE](LICENSE)
para el texto completo.
