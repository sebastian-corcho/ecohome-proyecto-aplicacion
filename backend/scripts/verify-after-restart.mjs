import { io } from 'socket.io-client';

const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
const academicMessages = [
  'Stock confirmado para pedido ECO-2026-001',
  'Logística confirma alistamiento del pedido ECO-2026-001',
];

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${JSON.stringify(body)}`);
  return body;
}

function reconnect(token) {
  const socket = io(baseUrl, { auth: { token }, transports: ['websocket'] });
  const connected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('timeout conectando después del reinicio')), 5000);
    socket.once('connect', () => { clearTimeout(timeout); resolve(); });
    socket.once('connect_error', reject);
  });
  const history = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('timeout esperando historial después del reinicio')), 5000);
    socket.once('messages', (messages) => { clearTimeout(timeout); resolve(messages); });
    socket.once('connect_error', reject);
  });
  return { socket, connected, history };
}

async function main() {
  const auth = await request(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ username: 'ventas', password: 'ventas123' }),
  });
  const persisted = await request(`${baseUrl}/api/messages?limit=50`, {
    headers: { authorization: `Bearer ${auth.token}` },
  });
  const client = reconnect(auth.token);
  await client.connected;
  const history = await client.history;
  client.socket.close();
  const persistedTexts = persisted.messages.map((message) => message.text);
  const result = {
    timestamp: new Date().toISOString(),
    procedure: 'Backend detenido y vuelto a iniciar sin reiniciar ni eliminar el volumen PostgreSQL',
    authenticatedUser: 'ventas',
    persistedRowsReturnedByApi: persisted.messages.length,
    persistedAcademicMessagesStillAvailable: academicMessages.map((text) => ({ text, found: persistedTexts.includes(text) })),
    historyRowsDeliveredAfterRestart: history.length,
    historyTexts: history.map((message) => message.text),
    assertions: {
      loginAfterRestart: true,
      persistedMessagesStillAvailable: academicMessages.every((text) => persistedTexts.includes(text)),
      historyLoadedAfterRestart: history.length === 10,
    },
  };
  console.log(JSON.stringify(result, null, 2));
  if (Object.values(result.assertions).some((value) => value !== true)) {
    throw new Error('Falló la comprobación de persistencia después del reinicio');
  }
}

main().catch((error) => {
  console.error('[verify-after-restart] FAIL', error);
  process.exitCode = 1;
});
