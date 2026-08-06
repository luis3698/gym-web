import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { SESSION_EXPIRED_EVENT } from './api';
import { closeFaceIdMonitor } from './faceIdWindow';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Si el servidor rechaza cualquier petición por sesión vencida o inválida, se limpia
  // el usuario aquí: App.jsx redirige entonces al login en vez de dejar la interfaz
  // "logueada" fallando en cada acción. También se cierra la ventana de FaceID, que ya
  // no puede consultar la API.
  useEffect(() => {
    const onExpired = () => {
      setUser((current) => {
        if (!current) return current;
        closeFaceIdMonitor();
        return null;
      });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = async (username, password) => {
    const { data } = await api.post('/auth/login', { username, password });
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    closeFaceIdMonitor();
    try {
      await api.post('/auth/logout');
    } catch {
      // Aunque falle la llamada (API caída, sesión ya vencida), la sesión debe cerrarse
      // en el cliente: dejar al usuario dentro sería peor que perder el registro de
      // auditoría del cierre.
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
