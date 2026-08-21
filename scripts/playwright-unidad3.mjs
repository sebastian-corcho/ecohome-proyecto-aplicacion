import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(projectRoot, 'evidencias', 'unidad3', 'react');
const appUrl = process.env.APP_URL || 'http://localhost:5173';
const apiUrl = process.env.BASE_URL || 'http://localhost:3000';

async function waitForChat(page, username) {
  await page.locator('.chat-panel').waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForFunction((expected) => document.querySelector('.user-strip')?.textContent.includes(expected), username);
  await page.waitForFunction(() => document.querySelector('.connection-state')?.textContent.includes('En línea'));
}

async function waitForMessage(page, text) {
  await page.waitForFunction((expected) => [...document.querySelectorAll('.message-content p')]
    .some((element) => element.textContent.trim() === expected), text);
}

function parseCount(text, username) {
  const match = text.match(new RegExp(`${username} \\((\\d+)\\)`));
  if (!match) throw new Error(`No se encontro el contador de ${username}: ${text}`);
  return Number(match[1]);
}

async function login(page, username, password) {
  await page.goto(appUrl, { waitUntil: 'networkidle' });
  await page.locator('input[autocomplete="username"]').fill(username);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  await page.getByRole('button', { name: 'Entrar al chat' }).click();
  await waitForChat(page, username);
}

async function main() {
  await fs.mkdir(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: process.env.PLAYWRIGHT_HEADLESS !== 'false' });
  const ventasContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-CO' });
  const logisticaContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-CO' });
  const ventas = await ventasContext.newPage();
  const logistica = await logisticaContext.newPage();
  const productName = `Producto Unidad 3 ${Date.now()}`;
  const chatMessage = `React Unidad 3 ${Date.now()}`;
  const result = { timestamp: new Date().toISOString(), appUrl, apiUrl, productName, chatMessage, status: 'FAIL' };

  try {
    await Promise.all([
      login(ventas, 'ventas', 'ventas123'),
      login(logistica, 'logistica', 'logistica123'),
    ]);
    result.assertions = { login: true };
    await ventas.screenshot({ path: path.join(evidenceDir, '01-chat-inicial.png'), fullPage: true });

    await ventas.getByRole('button', { name: 'Productos' }).click();
    await ventas.locator('.products-shell').waitFor({ state: 'visible', timeout: 10000 });
    await ventas.waitForFunction(() => !document.querySelector('.product-list-card')?.textContent.includes('Cargando catálogo…'));
    const countBeforeText = await ventas.getByTestId('product-count').textContent();
    const countBefore = parseCount(countBeforeText, 'ventas');
    result.countBefore = countBefore;
    result.assertions.productCatalogLoaded = true;

    await ventas.getByTestId('product-name').fill(productName);
    await ventas.getByTestId('product-price').fill('24500');
    await ventas.getByRole('button', { name: 'Guardar producto' }).click();
    await ventas.getByTestId('product-row').filter({ hasText: productName }).waitFor({ state: 'visible', timeout: 10000 });
    const createdRow = ventas.getByTestId('product-row').filter({ hasText: productName });
    const createdText = await createdRow.textContent();
    const countAfterText = await ventas.getByTestId('product-count').textContent();
    const countAfter = parseCount(countAfterText, 'ventas');
    result.countAfter = countAfter;
    result.creatorText = createdText;
    result.assertions.productCreatorVisible = createdText.includes('Creado por ventas');
    result.assertions.counterIncreasedExactlyOne = countAfter === countBefore + 1;
    if (!result.assertions.productCreatorVisible || !result.assertions.counterIncreasedExactlyOne) throw new Error('La trazabilidad React o el contador no se actualizaron');
    await ventas.screenshot({ path: path.join(evidenceDir, '02-producto-creador-contador.png'), fullPage: true });

    await ventas.getByRole('button', { name: 'Chat' }).click();
    await waitForChat(ventas, 'ventas');
    await ventas.locator('.composer input').fill(chatMessage);
    await ventas.getByRole('button', { name: 'Enviar mensaje' }).click();
    await Promise.all([waitForMessage(ventas, chatMessage), waitForMessage(logistica, chatMessage)]);
    result.assertions.chatNavigation = true;
    result.assertions.chatMessageReceived = true;
    await ventas.screenshot({ path: path.join(evidenceDir, '03-chat-react-envia.png'), fullPage: true });
    await logistica.screenshot({ path: path.join(evidenceDir, '04-chat-react-recibe.png'), fullPage: true });

    result.status = Object.values(result.assertions).every(Boolean) ? 'PASS' : 'FAIL';
  } catch (error) {
    result.error = error.message;
  } finally {
    await ventasContext.close();
    await logisticaContext.close();
    await browser.close();
  }

  await fs.writeFile(path.join(evidenceDir, 'playwright-unidad3-results.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`[playwright-unidad3] ${result.status}`);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}

main().catch((error) => {
  console.error('[playwright-unidad3] FAIL', error);
  process.exitCode = 1;
});
