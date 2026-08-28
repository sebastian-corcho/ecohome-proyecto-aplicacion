import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';
import { pool, query } from '../src/db.js';

const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const evidencePath = path.join(projectRoot, 'evidencias', 'proyecto-aplicacion', 'backend', 'final-api-results.json');
const createdProductIds = [];
const createdUserIds = [];
const createdMessageTexts = [];

async function request(pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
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

function auth(token) {
  return { authorization: `Bearer ${token}` };
}

async function login(username, password) {
  const response = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
  assert(response.status === 200 && response.body?.token, `No se pudo iniciar sesion como ${username}`);
  return response.body;
}

function connectSocket(token, label) {
  const socket = io(baseUrl, { auth: { token }, transports: ['websocket'] });
  const connected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`${label}: timeout de conexion`)), 5000);
    socket.once('connect', () => { clearTimeout(timeout); resolve(); });
    socket.once('connect_error', (error) => { clearTimeout(timeout); reject(error); });
  });
  const history = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`${label}: timeout de historial`)), 5000);
    socket.once('messages', (messages) => { clearTimeout(timeout); resolve(messages); });
    socket.once('connect_error', (error) => { clearTimeout(timeout); reject(error); });
  });
  return { socket, connected, history };
}

function expectInvalidSocket(token) {
  const socket = io(baseUrl, { auth: { token }, transports: ['websocket'] });
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { socket.close(); reject(new Error('El socket no rechazo el JWT invalido')); }, 5000);
    socket.once('connect_error', (error) => { clearTimeout(timeout); socket.close(); resolve(error.message); });
  });
}

function nextMessage(socket, expectedText) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timeout del mensaje ${expectedText}`)), 5000);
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
    socket.timeout(5000).emit('new-message', { text }, (timeoutError, response) => {
      if (timeoutError) return reject(timeoutError);
      if (!response?.ok) return reject(new Error(response?.error || 'Ack de chat invalido'));
      return resolve(response);
    });
  });
}

async function cleanup() {
  if (createdMessageTexts.length) await query('DELETE FROM messages WHERE text = ANY($1::text[])', [createdMessageTexts]);
  if (createdProductIds.length) await query('DELETE FROM products WHERE id = ANY($1::bigint[])', [createdProductIds]);
  if (createdUserIds.length) await query('DELETE FROM users WHERE id = ANY($1::bigint[])', [createdUserIds]);
}

async function main() {
  const prefix = `final-${Date.now()}`;
  const signupUsername = `u${Date.now().toString().slice(-12)}`;
  const signupPassword = 'ProyectoDemo2026!';
  const result = { timestamp: new Date().toISOString(), baseUrl, prefix, status: 'FAIL', checks: {} };

  try {
    const signup = await request('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ username: signupUsername, password: signupPassword, role: 'admin' }),
    });
    assert(signup.status === 201 && signup.body?.token, 'Signup correcto no devolvio 201 y token');
    assert(signup.body.user.role === 'cliente', 'Signup permitio escalacion de rol');
    assert(!Object.hasOwn(signup.body.user, 'password_hash'), 'Signup devolvio password_hash');
    createdUserIds.push(signup.body.user.id);
    result.checks.signup = true;

    const duplicate = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ username: signupUsername, password: signupPassword }) });
    assert(duplicate.status === 409, 'Signup duplicado no devolvio 409');
    result.checks.signupDuplicate409 = true;
    const invalidSignup = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ username: 'x', password: 'short' }) });
    assert(invalidSignup.status === 400, 'Signup invalido no devolvio 400');
    result.checks.signupValidation400 = true;

    const ownerAuth = await login(signupUsername, signupPassword);
    const clientAuth = await login('cliente', 'ClienteDemo2026!');
    const adminAuth = await login('admin', 'AdminDemo2026!');
    const ventasAuth = await login('ventas', 'ventas123');
    result.checks.login = true;
    const wrongPassword = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: signupUsername, password: 'incorrecta' }) });
    assert(wrongPassword.status === 401, 'Password incorrecto no devolvio 401');
    result.checks.loginWrongPassword401 = true;

    const me = await request('/api/auth/me', { headers: auth(ownerAuth.token) });
    const protectedWithoutJwt = await request('/api/products');
    assert(me.status === 200 && me.body.user.username === signupUsername, 'auth/me no devolvio el usuario autenticado');
    assert(protectedWithoutJwt.status === 401, 'Ruta protegida acepto peticion sin JWT');
    result.checks.jwtProtectedRoutes = true;

    const statsBefore = await request('/api/users/me/stats', { headers: auth(ownerAuth.token) });
    assert(statsBefore.status === 200 && Number.isInteger(statsBefore.body.product_count), 'Stats iniciales invalidas');
    const productName = `${prefix}-owner`;
    const created = await request('/api/products', {
      method: 'POST',
      headers: auth(ownerAuth.token),
      body: JSON.stringify({ name: productName, price: '1250.50', created_by: adminAuth.user.id }),
    });
    assert(created.status === 201, 'POST /products no devolvio 201');
    const product = created.body.product;
    createdProductIds.push(product.id);
    assert(String(product.created_by) === String(ownerAuth.user.id), 'created_by no provino del JWT');
    assert(product.creator_username === signupUsername, 'creator_username no provino del JOIN');
    result.checks.createUsesJwtAndJoin = true;

    const statsAfterCreate = await request('/api/users/me/stats', { headers: auth(ownerAuth.token) });
    assert(statsAfterCreate.body.product_count === statsBefore.body.product_count + 1, 'El contador no aumento exactamente en 1');
    result.checks.statsIncrease = { before: statsBefore.body.product_count, after: statsAfterCreate.body.product_count };
    const list = await request('/api/products', { headers: auth(clientAuth.token) });
    const byId = await request(`/api/products/${product.id}`, { headers: auth(clientAuth.token) });
    const invalidId = await request('/api/products/no-es-un-id', { headers: auth(clientAuth.token) });
    const missing = await request('/api/products/999999999999', { headers: auth(clientAuth.token) });
    assert(list.status === 200 && list.body.products.some((item) => String(item.id) === String(product.id)), 'GET /products no incluyo el producto');
    assert(byId.status === 200 && byId.body.product.creator_username === signupUsername, 'GET /products/:id invalido');
    assert(invalidId.status === 400 && missing.status === 404, 'IDs invalidos/no existentes no tienen semantica HTTP correcta');
    result.checks.productsReadAndStatusCodes = true;
    const invalidProduct = await request('/api/products', { method: 'POST', headers: auth(ownerAuth.token), body: JSON.stringify({ name: '', price: -1 }) });
    assert(invalidProduct.status === 400, 'Producto invalido no devolvio 400');
    result.checks.productValidation400 = true;

    const foreignUpdate = await request(`/api/products/${product.id}`, { method: 'PUT', headers: auth(clientAuth.token), body: JSON.stringify({ name: `${prefix}-foreign`, price: 2 }) });
    const foreignDelete = await request(`/api/products/${product.id}`, { method: 'DELETE', headers: auth(clientAuth.token) });
    assert(foreignUpdate.status === 403 && foreignDelete.status === 403, 'Cliente ajeno pudo administrar el producto');
    result.checks.foreignClientForbidden403 = true;
    const ownUpdate = await request(`/api/products/${product.id}`, { method: 'PUT', headers: auth(ownerAuth.token), body: JSON.stringify({ name: `${prefix}-updated`, price: '1300.25', created_by: adminAuth.user.id }) });
    assert(ownUpdate.status === 200 && ownUpdate.body.product.creator_username === signupUsername, 'El creador cambio al editar');
    assert(String(ownUpdate.body.product.created_by) === String(ownerAuth.user.id), 'created_by cambio al editar');
    const adminUpdate = await request(`/api/products/${product.id}`, { method: 'PATCH', headers: auth(adminAuth.token), body: JSON.stringify({ name: `${prefix}-admin-updated`, price: '1400.75' }) });
    assert(adminUpdate.status === 200 && adminUpdate.body.product.creator_username === signupUsername, 'Admin no pudo actualizar el producto');
    result.checks.ownerAndAdminUpdate = true;

    const adminTargetResponse = await request('/api/products', { method: 'POST', headers: auth(ventasAuth.token), body: JSON.stringify({ name: `${prefix}-admin-target`, price: 20 }) });
    assert(adminTargetResponse.status === 201, 'No se pudo crear producto de prueba para admin');
    const adminTarget = adminTargetResponse.body.product;
    createdProductIds.push(adminTarget.id);
    const adminDelete = await request(`/api/products/${adminTarget.id}`, { method: 'DELETE', headers: auth(adminAuth.token) });
    assert(adminDelete.status === 204, 'Admin no pudo eliminar un producto');
    createdProductIds.splice(createdProductIds.indexOf(adminTarget.id), 1);
    const ownDelete = await request(`/api/products/${product.id}`, { method: 'DELETE', headers: auth(ownerAuth.token) });
    assert(ownDelete.status === 204, 'Creador no pudo eliminar su producto');
    createdProductIds.splice(createdProductIds.indexOf(product.id), 1);
    const afterDelete = await request(`/api/products/${product.id}`, { headers: auth(ownerAuth.token) });
    const statsAfterDelete = await request('/api/users/me/stats', { headers: auth(ownerAuth.token) });
    assert(afterDelete.status === 404 && statsAfterDelete.body.product_count === statsBefore.body.product_count, 'Delete/stats no reflejan PostgreSQL');
    result.checks.deleteOwnerAdminAndStats = true;

    const invalidJwtMessage = await expectInvalidSocket('jwt-final-invalido');
    assert(invalidJwtMessage.includes('JWT'), 'Socket no rechazo JWT invalido');
    const ownerSocket = connectSocket(ownerAuth.token, 'owner');
    const clientSocket = connectSocket(clientAuth.token, 'client');
    await Promise.all([ownerSocket.connected, clientSocket.connected]);
    const initialHistories = await Promise.all([ownerSocket.history, clientSocket.history]);
    assert(initialHistories.every((history) => history.length <= 10), 'Socket devolvio mas de 10 mensajes iniciales');
    result.checks.chatInitialHistoryMax10 = initialHistories.map((history) => history.length);
    const markerMessages = Array.from({ length: 12 }, (_, index) => `${prefix}-chat-${String(index + 1).padStart(2, '0')}`);
    for (const text of markerMessages) {
      createdMessageTexts.push(text);
      const ownerEvent = nextMessage(ownerSocket.socket, text);
      const clientEvent = nextMessage(clientSocket.socket, text);
      await sendMessage(ownerSocket.socket, text);
      await Promise.all([ownerEvent, clientEvent]);
    }
    ownerSocket.socket.close();
    clientSocket.socket.close();
    const reconnect = connectSocket(clientAuth.token, 'client-reconnect');
    await reconnect.connected;
    const reconnectHistory = await reconnect.history;
    reconnect.socket.close();
    const expectedLastTen = markerMessages.slice(-10);
    assert(reconnectHistory.length === 10, 'Reconectar no recibio exactamente 10 mensajes');
    assert(JSON.stringify(reconnectHistory.map((message) => message.text)) === JSON.stringify(expectedLastTen), 'El historial no esta en orden cronologico con los ultimos 10');
    const persistedMessages = await request('/api/messages?limit=50', { headers: auth(ownerAuth.token) });
    assert(persistedMessages.body.messages.some((message) => message.text === markerMessages[11]), 'Mensaje Socket.IO no quedo persistido');
    result.checks.chatJwtHistoryBroadcastPersistence = true;
    result.checks.chatInvalidJwt = invalidJwtMessage;
    result.status = 'PASS';
    result.assertions = Object.fromEntries(Object.keys(result.checks).map((key) => [key, true]));
  } catch (error) {
    result.error = error.message;
  } finally {
    try { await cleanup(); } catch (error) { result.cleanupError = error.message; }
    await fs.mkdir(path.dirname(evidencePath), { recursive: true });
    await fs.writeFile(evidencePath, `${JSON.stringify(result, null, 2)}\n`);
    await pool.end();
  }
  console.log(`[final-api-tests] ${result.status}`);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}

main().catch((error) => {
  console.error('[final-api-tests] FAIL', error);
  process.exitCode = 1;
});
