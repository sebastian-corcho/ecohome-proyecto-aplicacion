import { useCallback, useEffect, useState } from 'react';
import Login from './components/Login.jsx';
import Chat from './components/Chat.jsx';
import Products from './components/Products.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const TOKEN_KEY = 'ecohome.jwt';
const USER_KEY = 'ecohome.user';

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);
  const [view, setView] = useState('products');
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      if (!token || !user) {
        if (!cancelled) setRestoring(false);
        return;
      }
      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: { authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error('Sesion expirada');
        const body = await response.json();
        if (!cancelled) setUser(body.user);
      } catch {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setRestoring(false);
      }
    }
    restore();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (token && user) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  }, [token, user]);

  function handleLogin(session) {
    setToken(session.token);
    setUser(session.user);
    setView('products');
  }

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setView('products');
  }, []);

  if (restoring) return <main className="loading-shell" aria-live="polite">Comprobando sesión…</main>;
  if (!token || !user) return <Login apiUrl={API_URL} onLogin={handleLogin} />;

  if (view === 'products') {
    return <Products apiUrl={API_URL} token={token} user={user} onChat={() => setView('chat')} onLogout={handleLogout} onUnauthorized={handleLogout} />;
  }

  return <Chat apiUrl={API_URL} token={token} user={user} onProducts={() => setView('products')} onLogout={handleLogout} />;
}
