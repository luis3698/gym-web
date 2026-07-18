import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../api';
import { openBlankFaceIdWindow, navigateFaceIdWindow } from '../faceIdWindow';

const STAFF_ROLES = ['ADMIN', 'CAJA', 'ENTRENADOR'];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    // E2 - Campos incompletos
    if (!username || !password) {
      setError('Usuario y contraseña son obligatorios.');
      return;
    }
    setBusy(true);
    setError('');

    // La ventana de reconocimiento facial debe abrirse dentro del mismo gesto de clic
    // (antes de cualquier await) para que el navegador no la bloquee como popup.
    const faceIdWindow = openBlankFaceIdWindow();

    try {
      const user = await login(username, password);
      if (STAFF_ROLES.includes(user.role)) {
        navigateFaceIdWindow(faceIdWindow);
      } else {
        faceIdWindow?.close();
      }
      navigate('/');
    } catch (err) {
      faceIdWindow?.close();
      setError(errorMessage(err, 'Usuario o contraseña incorrectos.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-lg">
        <div className="mb-6 text-center">
          <div className="mb-2 text-4xl">🏋️</div>
          <h1 className="text-xl font-bold text-slate-800">GymManager Pro</h1>
          <p className="mt-1 text-sm text-slate-500">Inicia sesión para continuar</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Usuario o correo electrónico
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input"
              autoFocus
              autoComplete="username"
            />
          </label>
          <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
            Contraseña
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              autoComplete="current-password"
            />
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={!username || !password || busy}
            className="btn-primary w-full"
          >
            {busy ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-slate-400">
          ¿Olvidaste tu contraseña? Contacta a un administrador.
        </p>
      </div>
    </div>
  );
}
