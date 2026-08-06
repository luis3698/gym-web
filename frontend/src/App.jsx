import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';

// Cada módulo se carga cuando se entra en su ruta. Así el arranque no arrastra las
// gráficas (recharts), el generador de PDF (jsPDF) ni el motor de reconocimiento
// facial: un cliente que solo mira su panel no descarga nada de eso.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Clients = lazy(() => import('./pages/Clients'));
const Memberships = lazy(() => import('./pages/Memberships'));
const Sales = lazy(() => import('./pages/Sales'));
const AuditLogs = lazy(() => import('./pages/AuditLogs'));
const FaceIdMonitor = lazy(() => import('./pages/FaceIdMonitor'));
const BlogAdmin = lazy(() => import('./pages/BlogAdmin'));
const ScheduleAdmin = lazy(() => import('./pages/ScheduleAdmin'));
const ClientBlog = lazy(() => import('./pages/ClientBlog'));
const ClientSchedule = lazy(() => import('./pages/ClientSchedule'));
const ClientHome = lazy(() => import('./pages/ClientHome'));

const STAFF_ROLES = ['ADMIN', 'CAJA', 'ENTRENADOR'];

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-500">
      Cargando…
    </div>
  );
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

// El módulo "Inicio" cambia de contenido según el rol: dashboard administrativo
// para el personal, panel personalizado (racha + asistencia) para el Cliente.
function Home() {
  const { user } = useAuth();
  return user.role === 'CLIENTE' ? <ClientHome /> : <Dashboard />;
}

export default function App() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route
        path="/faceid-monitor"
        element={
          <ProtectedRoute roles={STAFF_ROLES}>
            <FaceIdMonitor />
          </ProtectedRoute>
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Home />} />
        <Route
          path="/clientes"
          element={
            <ProtectedRoute roles={['ADMIN', 'CAJA']}>
              <Clients />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inscripciones"
          element={
            <ProtectedRoute roles={['ADMIN', 'CAJA']}>
              <Memberships />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ventas"
          element={
            <ProtectedRoute roles={['ADMIN', 'CAJA']}>
              <Sales />
            </ProtectedRoute>
          }
        />
        <Route
          path="/auditoria"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AuditLogs />
            </ProtectedRoute>
          }
        />
        <Route
          path="/blog-admin"
          element={
            <ProtectedRoute roles={STAFF_ROLES}>
              <BlogAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cronograma-admin"
          element={
            <ProtectedRoute roles={STAFF_ROLES}>
              <ScheduleAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/informacion-general"
          element={
            <ProtectedRoute roles={['CLIENTE']}>
              <ClientBlog />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cronograma"
          element={
            <ProtectedRoute roles={['CLIENTE']}>
              <ClientSchedule />
            </ProtectedRoute>
          }
        />
      </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
