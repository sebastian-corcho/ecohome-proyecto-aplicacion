import { useEffect, useState } from 'react';
import Login from './components/Login.jsx';
import Chat from './components/Chat.jsx';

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

  return <Chat apiUrl={API_URL} token={token} user={user} onLogout={handleLogout} />;
}
