import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(projectRoot, 'evidencias', 'unidad3', 'flutter');
const appUrl = process.env.FLUTTER_APP_URL || 'http://localhost:5200';

async function login(page, username, password) {
  await page.goto(appUrl, { waitUntil: 'networkidle' });
  const accessibilityPlaceholder = page.locator('flt-semantics-placeholder');
  if (await accessibilityPlaceholder.count()) {
    await accessibilityPlaceholder.evaluate((element) => element.click());
    await page.waitForTimeout(500);
  }
  await page.getByText('Entrar', { exact: true }).waitFor({ state: 'visible', timeout: 15000 });
  const inputs = page.locator('input');
  await inputs.nth(0).fill(username);
  await inputs.nth(1).fill(password);
  await page.getByText('Entrar', { exact: true }).click();
  await page.getByText('Productos', { exact: true }).first().waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForFunction(() => document.body.textContent.includes('Catálogo'));
}

async function replaceInput(input, value) {
  await input.click();
  await input.page().waitForTimeout(300);
  await input.fill('');
  await input.page().waitForTimeout(300);
  await input.pressSequentially(value, { delay: 20 });
}

async function main() {
  await fs.mkdir(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: process.env.PLAYWRIGHT_HEADLESS !== 'false' });
  const ventasContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'es-CO' });
  const ventas = await ventasContext.newPage();
  const productName = `Flutter Unidad 3 ${Date.now()}`;
  const chatMessage = `Flutter chat ${Date.now()}`;
  const result = { timestamp: new Date().toISOString(), appUrl, productName, chatMessage, status: 'FAIL' };

  try {
    await login(ventas, 'ventas', 'ventas123');
    result.assertions = { loginVentas: true };
    await ventas.screenshot({ path: path.join(evidenceDir, '01-login-productos.png'), fullPage: true });

    const ventasInputs = ventas.locator('input');
    await replaceInput(ventasInputs.nth(0), productName);
    await replaceInput(ventasInputs.nth(1), '8750');
    await ventas.getByText('Guardar producto', { exact: true }).click();
    await ventas.waitForFunction((expected) => document.body.textContent.includes(expected), productName);
    await ventas.waitForFunction(() => document.body.textContent.includes('Creado por ventas'));
    result.assertions.productAndCreatorVisible = true;
    result.assertions.counterVisible = (await ventas.locator('body').textContent()).match(/ventas \(\d+\)/) !== null;
    await ventas.screenshot({ path: path.join(evidenceDir, '02-producto-creador-contador.png'), fullPage: true });

    await ventas.getByRole('button', { name: 'Chat' }).click();
    await ventas.getByText('Chat interno', { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
    await ventas.waitForTimeout(5000);
    const chatInput = ventas.locator('input');
    await chatInput.fill(chatMessage);
    await ventas.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
    await ventas.waitForFunction((expected) => document.body.textContent.includes(expected), chatMessage);
    result.assertions.chatSentAndReceived = true;
    result.status = Object.values(result.assertions).every(Boolean) ? 'PASS' : 'FAIL';
    await ventas.screenshot({ path: path.join(evidenceDir, '03-chat-envia.png'), fullPage: true });
    await ventas.screenshot({ path: path.join(evidenceDir, '04-chat-recibe.png'), fullPage: true });
  } catch (error) {
    result.error = error.message;
  } finally {
    await ventasContext.close();
    await browser.close();
  }

  await fs.writeFile(path.join(evidenceDir, 'flutter-web-unidad3-results.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`[flutter-web-unidad3] ${result.status}`);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}

main().catch((error) => {
  console.error('[flutter-web-unidad3] FAIL', error);
  process.exitCode = 1;
});
