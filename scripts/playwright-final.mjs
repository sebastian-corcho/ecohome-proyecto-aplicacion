import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(projectRoot, 'evidencias', 'proyecto-aplicacion', 'web');
const appUrl = process.env.APP_URL || 'http://localhost:5173';

async function login(page, username, password) {
  await page.goto(appUrl, { waitUntil: 'networkidle' });
  await page.getByLabel('Usuario').fill(username);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.locator('.creator-count').waitFor({ state: 'visible', timeout: 10000 });
  await page.getByText(username, { exact: true }).first().waitFor({ state: 'visible' });
}

async function readCount(page) {
  const text = await page.locator('.creator-count strong').textContent();
  const match = text?.match(/\((\d+)\)/);
  if (!match) throw new Error(`No se pudo leer NombreUsuario (N): ${text}`);
  return Number(match[1]);
}

async function waitChat(page) {
  await page.getByRole('button', { name: 'Chat' }).click();
  await page.locator('.chat-panel').waitFor({ state: 'visible', timeout: 10000 });
  await page.getByText('En línea', { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
}

async function main() {
  await fs.mkdir(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: process.env.PLAYWRIGHT_HEADLESS !== 'false' });
  const clientContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-CO' });
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-CO' });
  const client = await clientContext.newPage();
  const admin = await adminContext.newPage();
  const productName = `Producto E2E final ${Date.now()}`;
  const editedProductName = `${productName} editado`;
  const chatMessage = `Mensaje E2E final ${Date.now()}`;
  const result = {
    timestamp: new Date().toISOString(),
    appUrl,
    status: 'FAIL',
    screenshots: [],
    assertions: {},
  };

  try {
    await client.goto(appUrl, { waitUntil: 'networkidle' });
    await client.screenshot({ path: path.join(evidenceDir, '01-login.png'), fullPage: true });
    result.screenshots.push('01-login.png');
    await client.getByRole('button', { name: 'Crear una cuenta nueva' }).click();
    await client.getByRole('button', { name: 'Crear cuenta' }).waitFor({ state: 'visible' });
    await client.screenshot({ path: path.join(evidenceDir, '02-signup.png'), fullPage: true });
    result.screenshots.push('02-signup.png');

    await login(client, 'cliente', 'ClienteDemo2026!');
    await login(admin, 'admin', 'AdminDemo2026!');
    result.assertions.login = true;
    const countBefore = await readCount(client);
    result.countBefore = countBefore;
    await client.screenshot({ path: path.join(evidenceDir, '03-catalogo-contador-antes.png'), fullPage: true });
    result.screenshots.push('03-catalogo-contador-antes.png');
    if (!(await client.getByText('Creado por', { exact: false }).count())) throw new Error('El catálogo no muestra creator_username');
    result.assertions.catalogCreatorVisible = true;

    await client.getByTestId('product-name').fill(productName);
    await client.getByTestId('product-price').fill('8750');
    await client.getByRole('button', { name: 'Guardar producto' }).click();
    const createdRow = client.getByTestId('product-row').filter({ hasText: productName });
    await createdRow.waitFor({ state: 'visible', timeout: 10000 });
    const countAfterCreate = await readCount(client);
    if (countAfterCreate !== countBefore + 1) throw new Error(`El contador no subió: ${countBefore} -> ${countAfterCreate}`);
    result.countAfterCreate = countAfterCreate;
    result.assertions.createAndCounter = true;
    await client.screenshot({ path: path.join(evidenceDir, '04-producto-creado-contador-despues.png'), fullPage: true });
    result.screenshots.push('04-producto-creado-contador-despues.png');

    await createdRow.getByRole('button', { name: 'Editar' }).click();
    await client.getByTestId('product-name').fill(editedProductName);
    await client.getByTestId('product-price').fill('9000');
    await client.getByRole('button', { name: 'Actualizar producto' }).click();
    const editedRow = client.getByTestId('product-row').filter({ hasText: editedProductName });
    await editedRow.waitFor({ state: 'visible', timeout: 10000 });
    result.assertions.editConfirmed = true;
    await client.screenshot({ path: path.join(evidenceDir, '05-producto-editado.png'), fullPage: true });
    result.screenshots.push('05-producto-editado.png');

    client.once('dialog', (dialog) => dialog.accept());
    await editedRow.getByRole('button', { name: 'Eliminar' }).click();
    await editedRow.waitFor({ state: 'hidden', timeout: 10000 });
    const countAfterDelete = await readCount(client);
    if (countAfterDelete !== countBefore) throw new Error(`El contador no volvió al valor real tras eliminar: ${countAfterDelete}`);
    result.countAfterDelete = countAfterDelete;
    result.assertions.deleteConfirmed = true;
    await client.screenshot({ path: path.join(evidenceDir, '06-producto-eliminado.png'), fullPage: true });
    result.screenshots.push('06-producto-eliminado.png');

    await waitChat(client);
    await waitChat(admin);
    result.assertions.chatConnected = true;
    const initialHistoryCount = await admin.getByTestId('chat-message').count();
    if (initialHistoryCount !== 10) throw new Error(`El historial inicial no contiene exactamente 10 mensajes: ${initialHistoryCount}`);
    result.initialHistoryCount = initialHistoryCount;
    await client.screenshot({ path: path.join(evidenceDir, '07-chat-historial.png'), fullPage: true });
    result.screenshots.push('07-chat-historial.png');

    await client.getByLabel('Mensaje para el equipo').fill(chatMessage);
    await client.getByRole('button', { name: 'Enviar mensaje' }).click();
    await client.getByText(chatMessage, { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
    await admin.getByText(chatMessage, { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
    result.assertions.realtimeBroadcast = true;
    await client.screenshot({ path: path.join(evidenceDir, '08-chat-tiempo-real-envia.png'), fullPage: true });
    await admin.screenshot({ path: path.join(evidenceDir, '09-chat-tiempo-real-recibe.png'), fullPage: true });
    result.screenshots.push('08-chat-tiempo-real-envia.png', '09-chat-tiempo-real-recibe.png');

    await admin.reload({ waitUntil: 'networkidle' });
    await waitChat(admin);
    const historyAfterReload = await admin.getByTestId('chat-message').count();
    if (historyAfterReload !== 10) throw new Error(`El historial tras reconectar no contiene 10 mensajes: ${historyAfterReload}`);
    result.historyAfterReloadCount = historyAfterReload;
    result.assertions.historyAfterReconnect = true;
    await admin.screenshot({ path: path.join(evidenceDir, '10-chat-historial-reconexion.png'), fullPage: true });
    result.screenshots.push('10-chat-historial-reconexion.png');
    result.status = 'PASS';
  } catch (error) {
    result.error = error.message;
  } finally {
    await clientContext.close();
    await adminContext.close();
    await browser.close();
    await fs.writeFile(path.join(evidenceDir, 'playwright-final-results.json'), `${JSON.stringify(result, null, 2)}\n`);
  }

  console.log(`[playwright-final] ${result.status}`);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}

main().catch((error) => {
  console.error('[playwright-final] FAIL', error);
  process.exitCode = 1;
});
