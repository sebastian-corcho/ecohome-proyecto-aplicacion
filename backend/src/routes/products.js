import { Router } from 'express';
import { authenticateToken } from '../auth.js';
import { getProducts, insertProduct } from '../db.js';

export const productsRouter = Router();

function parseProductInput(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const rawPrice = body?.price;
  if (typeof rawPrice === 'string' && !rawPrice.trim()) {
    return { error: 'El precio debe ser un numero entre 0 y 9999999999.99' };
  }
  const price = typeof rawPrice === 'number' || typeof rawPrice === 'string'
    ? Number(rawPrice)
    : NaN;

  if (!name || name.length > 120) {
    return { error: 'El nombre debe tener entre 1 y 120 caracteres' };
  }
  if (!Number.isFinite(price) || price < 0 || price > 9999999999.99) {
    return { error: 'El precio debe ser un numero entre 0 y 9999999999.99' };
  }
  return { name, price: price.toFixed(2) };
}

productsRouter.get('/', authenticateToken, async (_req, res, next) => {
  try {
    const products = await getProducts();
    return res.json({ products, count: products.length });
  } catch (error) {
    return next(error);
  }
});

productsRouter.post('/', authenticateToken, async (req, res, next) => {
  try {
    const input = parseProductInput(req.body);
    if (input.error) return res.status(400).json({ error: input.error });

    // created_by nunca se toma del body: req.user proviene del JWT y de PostgreSQL.
    const product = await insertProduct({
      name: input.name,
      price: input.price,
      createdBy: req.user.id,
    });
    return res.status(201).json({ product });
  } catch (error) {
    return next(error);
  }
});
