import { io } from 'socket.io-client';
import { pool, query } from '../src/db.js';

const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
const runMarker = `last10-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const markerMessages = Array.from({ length: 12 }, (_, index) => (
  `Validación últimos 10 · ${runMarker} · mensaje ${String(index + 1).padStart(2, '0')}`
));

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${JSON.stringify(body)}`);
  return body;
}

function connect(token) {
  const socket = io(baseUrl, { auth: { token }, transports: ['websocket'] });
  const connected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('timeout de conexión')), 5000);
    socket.once('connect', () => { clearTimeout(timeout); resolve(); });
    socket.once('connect_error', reject);
  });
  const history = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('timeout de historial')), 5000);
    socket.once('messages', (messages) => { clearTimeout(timeout); resolve(messages); });
    socket.once('connect_error', reject);
  });
  return { socket, connected, history };
}

function send(socket, text) {
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit('new-message', { text }, (error, response) => {
      if (error) return reject(error);
      if (!response?.ok) return reject(new Error(response?.error || 'acknowledgement inválido'));
      return resolve(response);
    });
  });
}

async function main() {
  let first;
  let second;
  try {
    const auth = await request(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ username: 'ventas', password: 'ventas123' }),
    });
    first = connect(auth.token);
    await first.connected;
    await first.history;

    for (const marker of markerMessages) await send(first.socket, marker);
    first.socket.close();
    first = undefined;

    second = connect(auth.token);
    await second.connected;
    const history = await second.history;
    second.socket.close();
    second = undefined;

    const expected = markerMessages.slice(-10);
    const actual = history.map((message) => message.text);
    const chronological = history.every((message, index) => index === 0 || (
      Number(history[index - 1].id) < Number(message.id)
      && new Date(history[index - 1].created_at) <= new Date(message.created_at)
    ));
    const result = {
      timestamp: new Date().toISOString(),
      baseUrl,
      runMarker,
      messagesInsertedForControlledTest: markerMessages.length,
      exactInitialMessagesDelivered: history.length,
      expected,
      actual,
      twoOldestExcluded: !actual.includes(markerMessages[0]) && !actual.includes(markerMessages[1]),
      chronological,
      assertions: {
        atLeastTwelveStoredForControlledTest: markerMessages.length >= 12,
        exactlyTenInitialMessages: history.length === 10,
        latestTenOnly: JSON.stringify(actual) === JSON.stringify(expected),
        twoOldestExcluded: !actual.includes(markerMessages[0]) && !actual.includes(markerMessages[1]),
        naturalChronologicalOrder: chronological,
      },
    };
    console.log(JSON.stringify(result, null, 2));
    if (Object.values(result.assertions).some((value) => value !== true)) {
      throw new Error('Falló la validación de los últimos 10 mensajes');
    }
  } finally {
    first?.socket.close();
    second?.socket.close();
    await query('DELETE FROM messages WHERE text LIKE $1', [`Validación últimos 10 · ${runMarker} ·%`]);
    await pool.end();
  }
}

main().catch((error) => {
  console.error('[validate-last-ten] FAIL', error);
  process.exitCode = 1;
});
