import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import Memberships from './pages/Memberships';
import Sales from './pages/Sales';
import AuditLogs from './pages/AuditLogs';
import FaceIdMonitor from './pages/FaceIdMonitor';
import BlogAdmin from './pages/BlogAdmin';
import ScheduleAdmin from './pages/ScheduleAdmin';
import ClientBlog from './pages/ClientBlog';
import ClientSchedule from './pages/ClientSchedule';
import ClientHome from './pages/ClientHome';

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
  );
}
