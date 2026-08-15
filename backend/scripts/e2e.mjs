import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const evidenceDirs = [
  path.join(projectRoot, 'evidence'),
  path.join(projectRoot, 'evidencias'),
];

async function jsonRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${JSON.stringify(body)}`);
  return body;
}

function connectClient(token, label) {
  const socket = io(baseUrl, { auth: { token }, transports: ['websocket'] });
  const history = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`${label}: timeout esperando historial`)), 5000);
    socket.once('messages', (messages) => {
      clearTimeout(timeout);
      resolve(messages);
    });
    socket.once('connect_error', reject);
  });
  const connected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`${label}: timeout de conexion`)), 5000);
    socket.once('connect', () => {
      clearTimeout(timeout);
      resolve();
    });
    socket.once('connect_error', reject);
  });
  return { socket, connected, history };
}

function nextMessage(socket, expectedText) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`timeout esperando mensaje ${expectedText}`)), 5000);
    const listener = (message) => {
      if (message.text !== expectedText) return;
      clearTimeout(timeout);
      socket.off('new-message', listener);
      resolve(message);
    };
    socket.on('new-message', listener);
  });
}

function sendMessage(socket, text) {
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit('new-message', { text }, (error, response) => {
      if (error) return reject(error);
      if (!response?.ok) return reject(new Error(response?.error || 'acknowledgement invalido'));
      return resolve(response);
    });
  });
}

async function expectUnauthorizedSocket(token) {
  const socket = io(baseUrl, { auth: { token }, transports: ['websocket'] });
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.close();
      reject(new Error('El socket no rechazo el JWT invalido'));
    }, 5000);
    socket.once('connect_error', (error) => {
      clearTimeout(timeout);
      socket.close();
      resolve(error.message);
    });
  });
}

async function main() {
  const aliceAuth = await jsonRequest(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ username: 'ventas', password: 'ventas123' }),
  });
  const bobAuth = await jsonRequest(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ username: 'logistica', password: 'logistica123' }),
  });

  const alice = connectClient(aliceAuth.token, 'ventas');
  const bob = connectClient(bobAuth.token, 'logistica');
  await Promise.all([alice.connected, bob.connected]);
  const initialHistories = await Promise.all([alice.history, bob.history]);

  const sentTexts = Array.from({ length: 12 }, (_, index) => `e2e-paralelo-${String(index + 1).padStart(2, '0')}`);
  const receivedByBoth = [];
  for (const text of sentTexts) {
    const aliceMessage = nextMessage(alice.socket, text);
    const bobMessage = nextMessage(bob.socket, text);
    const acknowledgement = sendMessage(alice.socket, text);
    const [fromAlice, fromBob] = await Promise.all([aliceMessage, bobMessage, acknowledgement]);
    receivedByBoth.push({ text: fromAlice.text, aliceUser: fromAlice.username, bobUser: fromBob.username });
  }

  alice.socket.close();
  bob.socket.close();

  const bobReconnect = connectClient(bobAuth.token, 'logistica-reconnect');
  await bobReconnect.connected;
  const reconnectHistory = await bobReconnect.history;
  bobReconnect.socket.close();

  const apiHistory = await jsonRequest(`${baseUrl}/api/messages?limit=10`, {
    headers: { authorization: `Bearer ${aliceAuth.token}` },
  });
  const unauthorizedError = await expectUnauthorizedSocket('token-invalido-para-e2e');
  const expectedLastTen = sentTexts.slice(-10);
  const actualLastTen = reconnectHistory.map((message) => message.text);
  const apiLastTen = apiHistory.messages.map((message) => message.text);

  const result = {
    timestamp: new Date().toISOString(),
    baseUrl,
    usersInParallel: ['ventas', 'logistica'],
    initialHistoryLengths: initialHistories.map((messages) => messages.length),
    messagesSent: sentTexts.length,
    messagesReceivedByBoth: receivedByBoth.length,
    expectedLastTen,
    reconnectHistoryLastTen: actualLastTen,
    apiLastTen,
    jwtRejected: unauthorizedError,
    assertions: {
      twoClientsConnected: true,
      everyMessageBroadcastToBoth: receivedByBoth.length === sentTexts.length,
      reconnectReturnsLastTen: JSON.stringify(actualLastTen) === JSON.stringify(expectedLastTen),
      apiReturnsPersistedLastTen: JSON.stringify(apiLastTen) === JSON.stringify(expectedLastTen),
      invalidJwtRejected: unauthorizedError.includes('JWT'),
    },
  };

  for (const evidenceDir of evidenceDirs) {
    await fs.mkdir(evidenceDir, { recursive: true });
    await fs.writeFile(path.join(evidenceDir, 'e2e-results.json'), `${JSON.stringify(result, null, 2)}\n`);
  }
  console.log(JSON.stringify(result, null, 2));

  if (Object.values(result.assertions).some((value) => value !== true)) {
    throw new Error('Una o mas aserciones E2E fallaron');
  }
}

main().catch((error) => {
  console.error('[e2e] FAIL', error);
  process.exitCode = 1;
});
