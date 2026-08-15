import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-CO' });
const page = await context.newPage();

try {
  await page.goto(process.env.APP_URL || 'http://localhost:5173', { waitUntil: 'networkidle' });
  await page.locator('input[autocomplete="username"]').fill('ventas');
  await page.locator('input[autocomplete="current-password"]').fill('ventas123');
  await page.getByRole('button', { name: 'Entrar al chat' }).click();
  await page.locator('.chat-panel').waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('.connection-state')?.textContent.includes('En línea'));
  await page.waitForFunction(() => document.querySelectorAll('.message-row').length === 10);
  const historyCount = await page.locator('.message-row').count();
  await page.locator('.messages').evaluate((element) => {
    element.style.maxHeight = 'none';
    element.style.overflow = 'visible';
  });
  await page.screenshot({
    path: path.join(projectRoot, 'evidencias', '09-historial-despues-reinicio.png'),
    fullPage: true,
  });
  console.log(JSON.stringify({ screenshot: 'evidencias/09-historial-despues-reinicio.png', authenticatedUser: 'ventas', historyCount }, null, 2));
  if (historyCount !== 10) throw new Error(`Se esperaban 10 mensajes y llegaron ${historyCount}`);
} finally {
  await context.close();
  await browser.close();
}
