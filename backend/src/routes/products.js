import { Router } from 'express';
import { authenticateToken } from '../auth.js';
import {
  deleteProduct,
  getProductById,
  getProducts,
  insertProduct,
  updateProduct,
} from '../db.js';

export const productsRouter = Router();

function parseProductInput(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const rawPrice = body?.price;
  if (typeof rawPrice === 'string' && !rawPrice.trim()) {
    return { error: 'El precio debe ser un numero entre 0 y 9999999999.99' };
  }
  const priceText = typeof rawPrice === 'number' ? String(rawPrice) : rawPrice;
  const price = typeof priceText === 'string' && /^\d{1,10}(\.\d{1,2})?$/.test(priceText.trim())
    ? Number(priceText)
    : NaN;

  if (!name || name.length > 120) {
    return { error: 'El nombre debe tener entre 1 y 120 caracteres' };
  }
  if (!Number.isFinite(price) || price < 0 || price > 9999999999.99) {
    return { error: 'El precio debe ser un numero entre 0 y 9999999999.99' };
  }
  return { name, price: price.toFixed(2) };
}

function parseId(value) {
  if (!/^\d+$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function canManage(product, user) {
  return user.role === 'admin' || String(product.created_by) === String(user.id);
}

productsRouter.get('/', authenticateToken, async (_req, res, next) => {
  try {
    const products = await getProducts();
    return res.json({ products, count: products.length });
  } catch (error) {
    return next(error);
  }
});

productsRouter.get('/:id', authenticateToken, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'El id del producto no es valido' });
    const product = await getProductById(id);
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
    return res.json({ product });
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

async function editProduct(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'El id del producto no es valido' });
    const product = await getProductById(id);
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
    if (!canManage(product, req.user)) return res.status(403).json({ error: 'No puedes modificar este producto' });

    const input = parseProductInput(req.body);
    if (input.error) return res.status(400).json({ error: input.error });
    const updated = await updateProduct(id, input);
    return res.json({ product: updated });
  } catch (error) {
    return next(error);
  }
}

productsRouter.put('/:id', authenticateToken, editProduct);
productsRouter.patch('/:id', authenticateToken, editProduct);

productsRouter.delete('/:id', authenticateToken, async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'El id del producto no es valido' });
    const product = await getProductById(id);
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
    if (!canManage(product, req.user)) return res.status(403).json({ error: 'No puedes eliminar este producto' });
    await deleteProduct(id);
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});
