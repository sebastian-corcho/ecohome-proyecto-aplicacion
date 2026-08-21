import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const evidenceDir = path.join(projectRoot, 'evidencias', 'unidad3', 'pruebas');

async function request(pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  return { status: response.status, body };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const prefix = `unidad3-${Date.now()}`;
  const checks = {};
  const result = { timestamp: new Date().toISOString(), baseUrl, prefix, status: 'FAIL', checks };

  try {
    const ventasLogin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'ventas', password: 'ventas123' }),
    });
    const logisticaLogin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'logistica', password: 'logistica123' }),
    });
    assert(ventasLogin.status === 200 && ventasLogin.body.token, 'No se pudo autenticar ventas');
    assert(logisticaLogin.status === 200 && logisticaLogin.body.token, 'No se pudo autenticar logistica');
    checks.loginVentas = true;
    checks.loginLogistica = true;

    const ventasToken = ventasLogin.body.token;
    const logisticaToken = logisticaLogin.body.token;
    const ventasId = ventasLogin.body.user.id;
    const logisticaId = logisticaLogin.body.user.id;
    const auth = (token) => ({ authorization: `Bearer ${token}` });

    const spoofed = await request('/api/products', {
      method: 'POST',
      headers: auth(ventasToken),
      body: JSON.stringify({
        name: `${prefix}-ventas-spoof`,
        price: 50000,
        created_by: logisticaId,
        creator_username: 'logistica',
        user_id: logisticaId,
      }),
    });
    assert(spoofed.status === 201, 'No se pudo crear el producto de ventas');
    assert(spoofed.body.product.creator_username === 'ventas', 'created_by del body no fue ignorado');
    assert(String(spoofed.body.product.created_by) === String(ventasId), 'El producto no quedo asociado a ventas');
    checks.createdByFromJwt = true;
    checks.spoofIgnored = true;

    const logisticsProduct = await request('/api/products', {
      method: 'POST',
      headers: auth(logisticaToken),
      body: JSON.stringify({ name: `${prefix}-logistica`, price: '1200.50' }),
    });
    assert(logisticsProduct.status === 201, 'No se pudo crear el producto de logistica');
    assert(logisticsProduct.body.product.creator_username === 'logistica', 'JOIN no devolvio logistica');
    checks.secondCreator = true;

    const products = await request('/api/products', { headers: auth(ventasToken) });
    assert(products.status === 200, 'GET /api/products fallo');
    const listed = products.body.products || [];
    const listedNames = listed.map((product) => product.name);
    assert(listedNames.includes(spoofed.body.product.name), 'No aparece el producto de ventas');
    assert(listedNames.includes(logisticsProduct.body.product.name), 'No aparece el producto de logistica');
    assert(listed.some((product) => product.name === spoofed.body.product.name && product.creator_username === 'ventas'), 'Listado sin creador de ventas');
    assert(listed.some((product) => product.name === logisticsProduct.body.product.name && product.creator_username === 'logistica'), 'Listado sin creador de logistica');
    checks.listIncludesBothCreators = true;

    const initialStats = await request('/api/users/me/stats', { headers: auth(ventasToken) });
    assert(initialStats.status === 200 && initialStats.body.user.username === 'ventas', 'Stats iniciales invalidas');
    const countBefore = initialStats.body.product_count;
    assert(Number.isInteger(countBefore), 'product_count no es entero');
    checks.initialStats = countBefore;

    const additional = await request('/api/products', {
      method: 'POST',
      headers: auth(ventasToken),
      body: JSON.stringify({ name: `${prefix}-ventas-adicional`, price: 1 }),
    });
    assert(additional.status === 201 && additional.body.product.creator_username === 'ventas', 'Producto adicional invalido');
    const finalStats = await request('/api/users/me/stats', { headers: auth(ventasToken) });
    const countAfter = finalStats.body.product_count;
    assert(finalStats.status === 200 && countAfter === countBefore + 1, `El contador no aumento exactamente en 1: ${countBefore} -> ${countAfter}`);
    checks.counterIncreasedExactlyOne = { before: countBefore, after: countAfter };

    const unauthorized = await request('/api/products');
    assert(unauthorized.status === 401, 'GET /api/products acepto una peticion sin JWT');
    checks.rejectsWithoutJwt = true;

    const invalidName = await request('/api/products', {
      method: 'POST',
      headers: auth(ventasToken),
      body: JSON.stringify({ name: '', price: 10 }),
    });
    const invalidPrice = await request('/api/products', {
      method: 'POST',
      headers: auth(ventasToken),
      body: JSON.stringify({ name: `${prefix}-invalido`, price: -1 }),
    });
    assert(invalidName.status === 400 && invalidPrice.status === 400, 'Datos invalidos no fueron rechazados');
    checks.rejectsInvalidProductData = true;

    result.status = 'PASS';
    result.assertions = Object.fromEntries(Object.entries(checks).map(([key]) => [key, true]));
  } catch (error) {
    result.error = error.message;
  }

  await fs.mkdir(evidenceDir, { recursive: true });
  await fs.writeFile(path.join(evidenceDir, 'products-e2e-results.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`[products-e2e] ${result.status}`);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}

main().catch((error) => {
  console.error('[products-e2e] FAIL', error);
  process.exitCode = 1;
});
