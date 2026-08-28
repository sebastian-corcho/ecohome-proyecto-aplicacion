import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';

function formatTime(value) {
  return new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function initials(username) {
  return username.slice(0, 2).toUpperCase();
}

export default function Chat({ apiUrl, token, user, onProducts, onLogout }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('connecting');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const endOfMessages = useRef(null);
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = io(apiUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setStatus('connected');
      setError('');
    });
    socket.on('messages', (history) => setMessages(history));
    socket.on('new-message', (message) => setMessages((current) => [...current, message]));
    socket.on('connect_error', (connectError) => {
      setStatus('error');
      setError(connectError.message.includes('autorizado') ? 'Tu sesión ya no es válida.' : 'No se pudo conectar al chat.');
    });
    socket.on('chat-error', (chatError) => setError(chatError.error));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [apiUrl, token]);

  useEffect(() => {
    endOfMessages.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const connectionLabel = useMemo(() => {
    if (status === 'connected') return 'En línea';
    if (status === 'error') return 'Sin conexión';
    return 'Conectando…';
  }, [status]);

  function send(event) {
    event.preventDefault();
    const cleanText = text.trim();
    if (!cleanText || !socketRef.current?.connected || sending) return;

    setSending(true);
    setError('');
    socketRef.current.timeout(5000).emit('new-message', { text: cleanText }, (ackError, response) => {
      setSending(false);
      if (ackError || !response?.ok) setError(response?.error || 'No se pudo enviar el mensaje.');
      else setText('');
    });
  }

  return (
    <main className="chat-shell">
      <header className="topbar">
        <div className="topbar-brand"><span className="mini-mark">EH</span><span>EcoHome <em>workspace</em></span></div>
        <div className="topbar-context"><span className="live-dot" /> Chat interno · canal general</div>
        <div className="topbar-actions"><button className="nav-button" onClick={onProducts}>Productos</button><button className="nav-button active" onClick={() => {}}>Chat</button><button className="logout-button" onClick={onLogout}>Cerrar sesión</button></div>
      </header>
      <section className="chat-layout">
        <aside className="chat-sidebar">
          <div className="sidebar-heading"><span>Equipo</span><span className="member-count">3</span></div>
          <div className="team-list">
            <div className="team-member active"><span className="avatar avatar-ventas">VE</span><span><strong>Ventas</strong><small>Confirmaciones y promociones</small></span><i /></div>
            <div className="team-member"><span className="avatar avatar-logistica">LO</span><span><strong>Logística</strong><small>Stock, pedidos y envíos</small></span><i /></div>
            <div className="team-member"><span className="avatar avatar-soporte">SO</span><span><strong>Soporte</strong><small>PQRS y garantías</small></span><i /></div>
          </div>
          <div className="sidebar-note"><span className="note-icon">↗</span><p><strong>Todo queda trazable</strong><br />Los mensajes se guardan en PostgreSQL para que el equipo pueda volver a ellos.</p></div>
        </aside>
        <section className="chat-panel">
          <div className="chat-heading">
            <div><p className="eyebrow">Canal compartido</p><h1>Coordinación interna</h1><p>Ventas · Logística · Soporte</p></div>
            <div className="connection-state"><span className={status === 'connected' ? 'live-dot' : 'status-dot'} />{connectionLabel}</div>
          </div>
          <div className="history-banner"><span>◷</span><span>Historial reciente · se cargan los últimos 10 mensajes al entrar</span></div>
          <div className="messages" aria-live="polite">
            {messages.length === 0 && status === 'connected' && <div className="empty-state"><span>✦</span><p>Aún no hay mensajes.</p><small>Escribe la primera actualización del equipo.</small></div>}
            {messages.map((message) => {
              const own = message.user_id === user.id;
              return <article className={`message-row ${own ? 'own' : ''}`} key={message.id} data-testid="chat-message">
                <span className={`avatar message-avatar ${own ? 'avatar-own' : ''}`}>{initials(message.username)}</span>
                <div className="message-content"><div className="message-meta"><strong>{own ? 'Tú' : message.username}</strong><span>{message.role} · {formatTime(message.created_at)}</span></div><p>{message.text}</p></div>
              </article>;
            })}
            <div ref={endOfMessages} />
          </div>
          <form className="composer" onSubmit={send}>
            <label className="sr-only" htmlFor="chat-message-input">Mensaje para el equipo</label>
            <input id="chat-message-input" value={text} onChange={(event) => setText(event.target.value)} placeholder="Escribe una actualización para el equipo…" maxLength={1000} disabled={status !== 'connected'} />
            <button className="send-button" type="submit" disabled={!text.trim() || sending || status !== 'connected'} aria-label="Enviar mensaje">{sending ? '…' : '↑'}</button>
          </form>
          <div className="chat-footer"><span><span className="lock-icon">⌁</span> Conexión protegida con JWT</span><span>{text.length}/1000</span></div>
        </section>
      </section>
      <footer className="user-strip"><span className="avatar avatar-own">{initials(user.username)}</span><span>Sesión iniciada como <strong>{user.username}</strong> · {user.role}</span></footer>
      {error && <button className="toast-error" onClick={() => setError('')} role="alert">{error} <span>×</span></button>}
    </main>
  );
}
