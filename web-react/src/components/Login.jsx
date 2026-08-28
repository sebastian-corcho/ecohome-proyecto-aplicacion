import { useState } from 'react';

export default function Login({ apiUrl, onLogin }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('cliente');
  const [password, setPassword] = useState('ClienteDemo2026!');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'signup') {
        if (password !== confirmation) throw new Error('Las contraseñas no coinciden');
        if (!/^[a-z0-9_]{3,30}$/i.test(username.trim())) throw new Error('Usa entre 3 y 30 caracteres: letras, números o guion bajo');
        if (password.length < 8 || password.length > 72) throw new Error('La contraseña debe tener entre 8 y 72 caracteres');
      }
      const response = await fetch(`${apiUrl}/api/auth/${mode === 'signup' ? 'signup' : 'login'}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || (mode === 'signup' ? 'No se pudo crear la cuenta' : 'No se pudo iniciar sesión'));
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
        <p className="eyebrow">EcoHome Store · proyecto de aplicación</p>
        <h1>{mode === 'signup' ? 'Crea tu acceso al equipo.' : 'Coordinar mejor empieza aquí.'}</h1>
        <p className="auth-copy">
          {mode === 'signup'
            ? 'Regístrate como cliente para consultar el catálogo y participar en el chat compartido.'
            : 'Un espacio seguro para consultar productos, comunicar novedades y conservar la trazabilidad del equipo.'}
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
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
            />
          </label>
          {mode === 'signup' && <label>
            Confirmar contraseña
            <input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} type="password" autoComplete="new-password" required />
          </label>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? 'Procesando…' : mode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión'}
            <span aria-hidden="true">→</span>
          </button>
        </form>
        <button className="text-button" type="button" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(''); }}>
          {mode === 'signup' ? 'Ya tengo una cuenta' : 'Crear una cuenta nueva'}
        </button>
        <div className="demo-hint">
          <strong>Credenciales académicas demo</strong>
          <span>admin / AdminDemo2026! · cliente / ClienteDemo2026!</span>
        </div>
      </section>
      <aside className="auth-aside">
        <div className="aside-orbit orbit-one" />
        <div className="aside-orbit orbit-two" />
        <span className="aside-label">01 · catálogo + comunicación en tiempo real</span>
        <div className="aside-quote">“La información correcta, para el equipo correcto, en el momento correcto.”</div>
        <div className="aside-footer"><span className="live-dot" /> PostgreSQL · JWT · Socket.IO</div>
      </aside>
    </main>
  );
}
