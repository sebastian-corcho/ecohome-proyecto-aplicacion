import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = path.join(projectRoot, 'evidencias', 'proyecto-aplicacion', 'mobile');
const appUrl = process.env.FLUTTER_APP_URL || 'http://localhost:5201';

async function waitForText(page, text, timeout = 15000) {
  await page.getByText(text, { exact: true }).first().waitFor({ state: 'visible', timeout });
}

async function main() {
  await fs.mkdir(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: process.env.PLAYWRIGHT_HEADLESS !== 'false' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'es-CO' });
  const page = await context.newPage();
  const productName = `Flutter Web final ${Date.now()}`;
  const chatMessage = `Flutter Web chat final ${Date.now()}`;
  const result = { timestamp: new Date().toISOString(), appUrl, status: 'FAIL', screenshots: [], assertions: {} };

  try {
    await page.goto(appUrl, { waitUntil: 'networkidle' });
    const accessibilityPlaceholder = page.locator('flt-semantics-placeholder');
    if (await accessibilityPlaceholder.count()) {
      await accessibilityPlaceholder.evaluate((element) => element.click());
      await page.waitForTimeout(500);
    }
    await waitForText(page, 'Entrar');
    await page.screenshot({ path: path.join(evidenceDir, '01-flutter-web-login.png'), fullPage: true });
    result.screenshots.push('01-flutter-web-login.png');
    const inputs = page.locator('input');
    await inputs.nth(0).fill('ventas');
    await inputs.nth(1).fill('ventas123');
    await page.getByText('Entrar', { exact: true }).click();
    await waitForText(page, 'Catálogo');
    await page.waitForFunction(() => document.body.textContent.includes('Creado por'));
    result.assertions.loginCatalogCreator = true;
    await page.screenshot({ path: path.join(evidenceDir, '02-flutter-web-catalogo-creador-contador.png'), fullPage: true });
    result.screenshots.push('02-flutter-web-catalogo-creador-contador.png');

    const countText = await page.locator('body').textContent();
    const beforeMatch = countText.match(/ventas \((\d+)\)/);
    if (!beforeMatch) throw new Error('No se encontró Nombre (N) en Flutter Web');
    const countBefore = Number(beforeMatch[1]);
    await inputs.nth(0).fill(productName);
    await inputs.nth(1).click();
    await inputs.nth(1).pressSequentially('8750');
    await page.getByText('Guardar producto', { exact: true }).click();
    await page.waitForFunction((expected) => document.body.textContent.includes(expected), productName);
    await page.waitForFunction(() => document.body.textContent.includes('Creado por ventas'));
    const afterText = await page.locator('body').textContent();
    const afterMatch = afterText.match(/ventas \((\d+)\)/);
    if (!afterMatch || Number(afterMatch[1]) !== countBefore + 1) throw new Error('El contador Flutter Web no aumentó en 1');
    result.countBefore = countBefore;
    result.countAfter = Number(afterMatch[1]);
    result.assertions.createAndCounter = true;
    await page.screenshot({ path: path.join(evidenceDir, '03-flutter-web-producto-contador-despues.png'), fullPage: true });
    result.screenshots.push('03-flutter-web-producto-contador-despues.png');

    await page.getByText('Chat', { exact: true }).last().click();
    await waitForText(page, 'Chat interno');
    await page.waitForTimeout(4000);
    const chatInput = page.locator('input').last();
    await chatInput.fill(chatMessage);
    await page.getByText('Enviar mensaje', { exact: true }).click();
    await page.waitForFunction((expected) => document.body.textContent.includes(expected), chatMessage);
    result.assertions.chatHistoryAndRealtime = true;
    await page.screenshot({ path: path.join(evidenceDir, '04-flutter-web-chat.png'), fullPage: true });
    result.screenshots.push('04-flutter-web-chat.png');
    result.status = 'PASS';
  } catch (error) {
    result.error = error.message;
  } finally {
    await context.close();
    await browser.close();
    await fs.writeFile(path.join(evidenceDir, 'flutter-web-final-results.json'), `${JSON.stringify(result, null, 2)}\n`);
  }

  console.log(`[flutter-web-final] ${result.status}`);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}

main().catch((error) => {
  console.error('[flutter-web-final] FAIL', error);
  process.exitCode = 1;
});
