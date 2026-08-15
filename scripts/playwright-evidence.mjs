import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { io } from 'socket.io-client';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(projectRoot, 'evidencias');
const appUrl = process.env.APP_URL || 'http://localhost:5173';
const academicMessage = 'Stock confirmado para pedido ECO-2026-001';
const academicResponse = 'Logística confirma alistamiento del pedido ECO-2026-001';
const historyMessages = Array.from({ length: 10 }, (_, index) => (
  `Historial de coordinación ${String(index + 1).padStart(2, '0')} · pedido ECO-2026-001`
));

async function waitForChat(page, username) {
  await page.locator('.chat-panel').waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForFunction(
    (expectedUsername) => document.querySelector('.user-strip')?.textContent.includes(expectedUsername),
    username,
  );
  await page.waitForFunction(
    () => document.querySelector('.connection-state')?.textContent.includes('En línea'),
  );
}

async function messageCount(page, message) {
  return page.locator('.message-content p').filter({ hasText: message }).count();
}

async function waitForMessageCount(page, message, minimum) {
  await page.waitForFunction(
    ({ expectedMessage, expectedMinimum }) => [...document.querySelectorAll('.message-content p')]
      .filter((element) => element.textContent.trim() === expectedMessage).length >= expectedMinimum,
    { expectedMessage: message, expectedMinimum: minimum },
  );
}

async function login(page, username, password, screenshotName) {
  await page.goto(appUrl, { waitUntil: 'networkidle' });
  await page.locator('input[autocomplete="username"]').fill(username);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  await page.screenshot({ path: path.join(evidenceDir, screenshotName), fullPage: true });
  await page.getByRole('button', { name: 'Entrar al chat' }).click();
  await waitForChat(page, username);
}

async function sendMessage(page, receiver, message) {
  const senderCountBefore = await messageCount(page, message);
  const receiverCountBefore = await messageCount(receiver, message);
  const input = page.locator('.composer input');
  await page.waitForFunction(
    () => document.querySelector('.connection-state')?.textContent.includes('En línea'),
  );
  await input.fill(message);
  await page.waitForFunction(() => {
    const button = document.querySelector('.send-button');
    return button && !button.disabled;
  });
  await page.getByRole('button', { name: 'Enviar mensaje' }).click();
  await waitForMessageCount(page, message, senderCountBefore + 1);
  await waitForMessageCount(receiver, message, receiverCountBefore + 1);
}

async function seedHistoryViaSocket() {
  const loginResponse = await fetch('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'ventas', password: 'ventas123' }),
  });
  const auth = await loginResponse.json();
  if (!loginResponse.ok) throw new Error(`No se pudo autenticar el sembrador: ${JSON.stringify(auth)}`);

  const socket = io('http://localhost:3000', { auth: { token: auth.token }, transports: ['websocket'] });
  const connected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('timeout conectando sembrador')), 5000);
    socket.once('connect', () => { clearTimeout(timeout); resolve(); });
    socket.once('connect_error', reject);
  });
  const historyLoaded = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('timeout cargando historial del sembrador')), 5000);
    socket.once('messages', () => { clearTimeout(timeout); resolve(); });
    socket.once('connect_error', reject);
  });
  await connected;
  await historyLoaded;
  for (const message of historyMessages) {
    await new Promise((resolve, reject) => {
      socket.timeout(5000).emit('new-message', { text: message }, (error, response) => {
        if (error) return reject(error);
        if (!response?.ok) return reject(new Error(response?.error || 'falló el sembrado del historial'));
        return resolve();
      });
    });
  }
  socket.close();
}

async function main() {
  await fs.mkdir(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: process.env.PLAYWRIGHT_HEADLESS !== 'false' });
  const contextVentas = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-CO' });
  const contextLogistica = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-CO' });
  const ventas = await contextVentas.newPage();
  const logistica = await contextLogistica.newPage();

  try {
    await Promise.all([
      login(ventas, 'ventas', 'ventas123', '01-login-ventas.png'),
      login(logistica, 'logistica', 'logistica123', '02-login-logistica.png'),
    ]);

    await sendMessage(ventas, logistica, academicMessage);
    await ventas.getByText(academicMessage, { exact: true }).last().scrollIntoViewIfNeeded();
    await logistica.getByText(academicMessage, { exact: true }).last().scrollIntoViewIfNeeded();
    await ventas.screenshot({ path: path.join(evidenceDir, '03-chat-ventas-mensaje-enviado.png') });
    await logistica.screenshot({ path: path.join(evidenceDir, '04-chat-logistica-mensaje-recibido.png') });

    await sendMessage(logistica, ventas, academicResponse);
    await ventas.getByText(academicMessage, { exact: true }).last().scrollIntoViewIfNeeded();
    await ventas.getByText(academicResponse, { exact: true }).last().scrollIntoViewIfNeeded();
    await ventas.screenshot({ path: path.join(evidenceDir, '05-respuesta-logistica-recibida-ventas.png') });

    await seedHistoryViaSocket();

    await logistica.reload({ waitUntil: 'networkidle' });
    await waitForChat(logistica, 'logistica');
    await logistica.waitForFunction(() => document.querySelectorAll('.message-row').length === 10);
    const visibleHistory = await logistica.locator('.message-content p').allTextContents();
    const historyCount = await logistica.locator('.message-row').count();
    await logistica.locator('.messages').evaluate((element) => {
      element.style.maxHeight = 'none';
      element.style.overflow = 'visible';
    });
    await logistica.screenshot({ path: path.join(evidenceDir, '06-historial-ultimos-10.png'), fullPage: true });

    const result = {
      timestamp: new Date().toISOString(),
      appUrl,
      users: { ventas: 'ventas', logistica: 'logistica' },
      academicMessage,
      academicResponse,
      screenshots: [
        '01-login-ventas.png',
        '02-login-logistica.png',
        '03-chat-ventas-mensaje-enviado.png',
        '04-chat-logistica-mensaje-recibido.png',
        '05-respuesta-logistica-recibida-ventas.png',
        '06-historial-ultimos-10.png',
      ],
      historyCount,
      expectedHistory: historyMessages,
      visibleHistory,
      assertions: {
        ventasAuthenticated: true,
        logisticaAuthenticated: true,
        ventasMessageReceivedByLogistica: true,
        logisticaResponseReceivedByVentas: true,
        exactlyTenAfterReconnect: historyCount === 10,
        historyMatchesLatestTen: JSON.stringify(visibleHistory) === JSON.stringify(historyMessages),
      },
    };
    await fs.writeFile(path.join(evidenceDir, 'playwright-results.json'), `${JSON.stringify(result, null, 2)}\n`);
    console.log(JSON.stringify(result, null, 2));
    if (historyCount !== 10 || JSON.stringify(visibleHistory) !== JSON.stringify(historyMessages)) {
      throw new Error('La evidencia visual del historial no contiene exactamente los últimos 10 mensajes esperados');
    }
  } finally {
    await contextVentas.close();
    await contextLogistica.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error('[playwright-evidence] FAIL', error);
  process.exitCode = 1;
});
