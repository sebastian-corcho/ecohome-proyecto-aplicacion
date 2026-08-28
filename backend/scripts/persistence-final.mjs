import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';
import { pool, query } from '../src/db.js';

const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
const restartPort = Number(process.env.PERSISTENCE_PORT || 3001);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const evidencePath = path.join(projectRoot, 'evidencias', 'proyecto-aplicacion', 'pruebas', 'persistencia-after-restart.json');

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) },
  });
  const raw = await response.text();
  let body = null;
  if (raw) {
    try { body = JSON.parse(raw); } catch { body = { raw }; }
  }
  return { status: response.status, body };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function sendMessage(socket, text) {
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit('new-message', { text }, (timeoutError, response) => {
      if (timeoutError) return reject(timeoutError);
      if (!response?.ok) return reject(new Error(response?.error || 'No se pudo persistir el mensaje'));
      return resolve(response);
    });
  });
}

function connect(token, url) {
  const socket = io(url, { auth: { token }, transports: ['websocket'] });
  const connected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timeout conectando Socket.IO')), 7000);
    socket.once('connect', () => { clearTimeout(timeout); resolve(); });
    socket.once('connect_error', (error) => { clearTimeout(timeout); reject(error); });
  });
  const history = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timeout del historial Socket.IO')), 7000);
    socket.once('messages', (messages) => { clearTimeout(timeout); resolve(messages); });
    socket.once('connect_error', (error) => { clearTimeout(timeout); reject(error); });
  });
  return { socket, connected, history };
}

function startBackend(port, logLines) {
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(projectRoot, 'backend'),
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (chunk) => logLines.push(String(chunk)));
  child.stderr.on('data', (chunk) => logLines.push(String(chunk)));
  return child;
}

async function waitForHealth(url) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${url}/health`);
      if (response.ok) return;
    } catch {
      // El proceso aun esta inicializando.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`El backend no estuvo disponible en ${url}`);
}

async function stopBackend(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await new Promise((resolve) => {
    const timeout = setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 5000);
    child.once('exit', () => { clearTimeout(timeout); resolve(); });
  });
}

async function main() {
  const marker = `persistencia-final-${Date.now()}`;
  const productName = `${marker}-producto`;
  const messageText = `${marker}-mensaje persistido`;
  let productId;
  let backend;
  const logs = [];
  const result = {
    timestamp: new Date().toISOString(),
    baseUrl,
    restartUrl: `http://localhost:${restartPort}`,
    status: 'FAIL',
    procedure: 'Producto y mensaje creados contra PostgreSQL, backend detenido y reiniciado en otro proceso, mismos datos consultados despues del reinicio.',
  };

  try {
    const login = await request(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ username: 'cliente', password: 'ClienteDemo2026!' }),
    });
    assert(login.status === 200 && login.body.token, 'No se pudo autenticar cliente demo');
    const headers = { authorization: `Bearer ${login.body.token}` };
    const created = await request(`${baseUrl}/api/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: productName, price: '777.70' }),
    });
    assert(created.status === 201, 'No se pudo crear producto de persistencia');
    productId = created.body.product.id;
    const socket = connect(login.body.token, baseUrl);
    await Promise.all([socket.connected, socket.history]);
    await sendMessage(socket.socket, messageText);
    socket.socket.close();

    backend = startBackend(restartPort, logs);
    await waitForHealth(`http://localhost:${restartPort}`);
    await stopBackend(backend);
    backend = startBackend(restartPort, logs);
    await waitForHealth(`http://localhost:${restartPort}`);

    const productAfterRestart = await request(`http://localhost:${restartPort}/api/products/${productId}`, { headers });
    const messagesAfterRestart = await request(`http://localhost:${restartPort}/api/messages?limit=50`, { headers });
    const reconnected = connect(login.body.token, `http://localhost:${restartPort}`);
    await reconnected.connected;
    const historyAfterRestart = await reconnected.history;
    reconnected.socket.close();
    assert(productAfterRestart.status === 200 && productAfterRestart.body.product.name === productName, 'Producto no sobrevivio el reinicio');
    assert(messagesAfterRestart.status === 200 && messagesAfterRestart.body.messages.some((message) => message.text === messageText), 'Mensaje no sobrevivio el reinicio en la API');
    assert(historyAfterRestart.some((message) => message.text === messageText), 'Mensaje no sobrevivio el reinicio en historial Socket.IO');
    result.status = 'PASS';
    result.product = { id: productId, name: productAfterRestart.body.product.name, creator_username: productAfterRestart.body.product.creator_username };
    result.message = { text: messageText, foundInApi: true, foundInSocketHistory: true };
    result.backendRestart = { stoppedAndStarted: true, logs: logs.join('').split('\n').filter(Boolean) };
    result.assertions = { productAfterRestart: true, messageInDatabaseAfterRestart: true, messageInSocketHistoryAfterRestart: true };
  } catch (error) {
    result.error = error.message;
  } finally {
    await stopBackend(backend);
    if (productId) await query('DELETE FROM products WHERE id = $1', [productId]);
    await query('DELETE FROM messages WHERE text = $1', [messageText]);
    await fs.mkdir(path.dirname(evidencePath), { recursive: true });
    await fs.writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`);
    await pool.end();
  }

  console.log(`[persistence-final] ${result.status}`);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}

main().catch((error) => {
  console.error('[persistence-final] FAIL', error);
  process.exitCode = 1;
});
