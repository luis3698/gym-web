import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { ROLES } from '../constants';
import EditProfileModal from './EditProfileModal';
import ChangePasswordModal from './ChangePasswordModal';
import CreateUserModal from './CreateUserModal';
import ManageUsersModal from './ManageUsersModal';
import ManageClientUsersModal from './ManageClientUsersModal';
import TariffsModal from './TariffsModal';
import EditClientProfileModal from './EditClientProfileModal';

export default function UserMenu() {
  const { user, setUser, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const navigate = useNavigate();

  const isAdmin = user.role === 'ADMIN';
  const isClient = user.role === 'CLIENTE';

  const close = () => setOpen(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 hover:bg-slate-50"
      >
        <div className="h-8 w-8 overflow-hidden rounded-full bg-indigo-100">
          {user.photo ? (
            <img src={user.photo} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-indigo-600">
              {user.firstName?.[0]}
            </div>
          )}
        </div>
        <span className="hidden text-sm font-medium text-slate-700 sm:inline">{user.firstName}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={close} />
          <div className="absolute right-0 z-40 mt-2 w-64 rounded-lg border bg-white py-2 shadow-lg">
            <div className="border-b px-4 py-2">
              <p className="text-sm font-semibold text-slate-800">{user.firstName} {user.lastName}</p>
              <p className="text-xs text-slate-500">{ROLES[user.role]}</p>
            </div>
            {!isClient && <MenuItem label="Editar datos de perfil" onClick={() => { setModal('profile'); close(); }} />}
            {!isClient && <MenuItem label="Cambiar contraseña" onClick={() => { setModal('password'); close(); }} />}
            {isClient && <MenuItem label="Editar perfil" onClick={() => { setModal('clientProfile'); close(); }} />}
            {isAdmin && <MenuItem label="Crear nuevo usuario" onClick={() => { setModal('createUser'); close(); }} />}
            {isAdmin && <MenuItem label="Administrar usuarios" onClick={() => { setModal('manageUsers'); close(); }} />}
            {isAdmin && <MenuItem label="Administrar usuarios cliente" onClick={() => { setModal('manageClientUsers'); close(); }} />}
            {isAdmin && <MenuItem label="Crear tarifas" onClick={() => { setModal('tariffs'); close(); }} />}
            <div className="mt-1 border-t pt-1">
              <MenuItem label="Cerrar sesión" onClick={handleLogout} danger />
            </div>
          </div>
        </>
      )}

      {modal === 'profile' && (
        <EditProfileModal
          user={user}
          onClose={() => setModal(null)}
          // La respuesta del servidor no trae `kind` (lo añade /auth/me al montar la
          // sesión). Reemplazar el usuario entero por ella lo borraba de la sesión.
          onSaved={(updated) => setUser((u) => ({ ...u, ...updated, kind: u.kind }))}
        />
      )}
      {modal === 'password' && <ChangePasswordModal onClose={() => setModal(null)} />}
      {modal === 'createUser' && <CreateUserModal onClose={() => setModal(null)} onCreated={() => {}} />}
      {modal === 'manageUsers' && <ManageUsersModal onClose={() => setModal(null)} />}
      {modal === 'manageClientUsers' && <ManageClientUsersModal onClose={() => setModal(null)} />}
      {modal === 'tariffs' && <TariffsModal onClose={() => setModal(null)} />}
      {modal === 'clientProfile' && (
        <EditClientProfileModal
          user={user}
          onClose={() => setModal(null)}
          onSaved={(updated) => setUser((u) => ({ ...u, ...updated, role: u.role, kind: u.kind }))}
        />
      )}
    </div>
  );
}

function MenuItem({ label, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      className={`block w-full px-4 py-2 text-left text-sm hover:bg-slate-50 ${danger ? 'text-red-600' : 'text-slate-700'}`}
    >
      {label}
    </button>
  );
}
