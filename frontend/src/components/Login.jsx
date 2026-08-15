import { useState } from 'react';

export default function Login({ apiUrl, onLogin }) {
  const [username, setUsername] = useState('ventas');
  const [password, setPassword] = useState('ventas123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'No se pudo iniciar sesión');
      onLogin(body);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark">EH</div>
        <p className="eyebrow">EcoHome Store · workspace interno</p>
        <h1>Coordinar mejor empieza aquí.</h1>
        <p className="auth-copy">
          Un canal seguro para Ventas, Logística y Soporte. Tus mensajes quedan disponibles para todo el equipo.
        </p>
        <form onSubmit={submit} className="auth-form">
          <label>
            Usuario
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label>
            Contraseña
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? 'Validando…' : 'Entrar al chat'}
            <span aria-hidden="true">→</span>
          </button>
        </form>
        <div className="demo-hint">
          <strong>Usuarios de prueba</strong>
          <span>ventas / ventas123 · logistica / logistica123 · soporte / soporte123</span>
        </div>
      </section>
      <aside className="auth-aside">
        <div className="aside-orbit orbit-one" />
        <div className="aside-orbit orbit-two" />
        <span className="aside-label">01 · comunicación en tiempo real</span>
        <div className="aside-quote">“La información correcta, para el equipo correcto, en el momento correcto.”</div>
        <div className="aside-footer"><span className="live-dot" /> PostgreSQL · JWT · Socket.IO</div>
      </aside>
    </main>
  );
}
