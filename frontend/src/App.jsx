import { useEffect, useState } from 'react';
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
  const [view, setView] = useState('chat');

  useEffect(() => {
    if (token && user) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  }, [token, user]);

  function handleLogin(session) {
    setToken(session.token);
    setUser(session.user);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }

  if (!token || !user) return <Login apiUrl={API_URL} onLogin={handleLogin} />;

  if (view === 'products') {
    return <Products apiUrl={API_URL} token={token} user={user} onChat={() => setView('chat')} onLogout={handleLogout} />;
  }

  return <Chat apiUrl={API_URL} token={token} user={user} onProducts={() => setView('products')} onLogout={handleLogout} />;
}
