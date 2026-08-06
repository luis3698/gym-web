import { NavLink } from 'react-router-dom';

const links = [
  { to: '/', label: 'Inicio', icon: '🏠', end: true },
  { to: '/clientes', label: 'Registro de usuarios', icon: '🧾' },
  { to: '/inscripciones', label: 'Inscripción de gym', icon: '📅' },
  { to: '/ventas', label: 'Venta de productos', icon: '🛒' },
  { to: '/blog-admin', label: 'Información general (admin)', icon: '📰' },
  { to: '/cronograma-admin', label: 'Cronograma (admin)', icon: '🗓️' },
  { to: '/auditoria', label: 'Registro de actividad', icon: '🕵️' },
  { to: '/informacion-general', label: 'Información general', icon: '📰' },
  { to: '/cronograma', label: 'Cronograma de actividades', icon: '🗓️' },
];

const rolesAllowed = {
  '/': ['ADMIN', 'CAJA', 'ENTRENADOR', 'CLIENTE'],
  '/clientes': ['ADMIN', 'CAJA'],
  '/inscripciones': ['ADMIN', 'CAJA'],
  '/ventas': ['ADMIN', 'CAJA'],
  '/blog-admin': ['ADMIN', 'CAJA', 'ENTRENADOR'],
  '/cronograma-admin': ['ADMIN', 'CAJA', 'ENTRENADOR'],
  '/auditoria': ['ADMIN'],
  '/informacion-general': ['CLIENTE'],
  '/cronograma': ['CLIENTE'],
};

export default function Sidebar({ open, role, onNavigate }) {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-64 transform overflow-y-auto bg-slate-900 text-slate-100 transition-transform duration-200 md:static md:translate-x-0 ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex h-16 items-center gap-2 border-b border-slate-800 px-5">
        <span className="text-xl font-bold text-indigo-400">🏋️ GymManager Pro</span>
      </div>
      <nav className="flex flex-col gap-1 p-3">
        {links
          .filter((l) => (rolesAllowed[l.to] || []).includes(role))
          .map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              // En móvil el menú se superpone al contenido: si no se cierra al navegar,
              // el usuario llega a la nueva página con el panel tapándola.
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`
              }
            >
              <span>{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
      </nav>
    </aside>
  );
}
