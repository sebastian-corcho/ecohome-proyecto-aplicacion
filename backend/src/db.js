import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { config } from './config.js';

const { Pool } = pg;
export const pool = new Pool({ connectionString: config.databaseUrl });

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(currentDir, '..', '..', 'db', 'schema.sql');
const migrationsDir = path.join(currentDir, '..', '..', 'db', 'migrations');

export function query(text, params) {
  return pool.query(text, params);
}

async function applyMigrations() {
  const entries = (await fs.readdir(migrationsDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .sort((left, right) => left.name.localeCompare(right.name));

  for (const entry of entries) {
    const migration = await fs.readFile(path.join(migrationsDir, entry.name), 'utf8');
    await query(migration);
  }
}

const demoUsers = [
  { username: 'admin', password: 'AdminDemo2026!', role: 'admin' },
  { username: 'cliente', password: 'ClienteDemo2026!', role: 'cliente' },
  { username: 'ventas', password: 'ventas123', role: 'ventas' },
  { username: 'logistica', password: 'logistica123', role: 'logistica' },
  { username: 'soporte', password: 'soporte123', role: 'soporte' },
];

export async function seedDemoUsers() {
  for (const demoUser of demoUsers) {
    const passwordHash = await bcrypt.hash(demoUser.password, 12);
    await query(
      `INSERT INTO users (username, password_hash, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (username) DO NOTHING`,
      [demoUser.username, passwordHash, demoUser.role],
    );
  }
}

export async function initializeDatabase({ retries = 30, seedDemo = false } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await query('SELECT 1');
      const schema = await fs.readFile(schemaPath, 'utf8');
      await query(schema);
      await applyMigrations();
      if (seedDemo) await seedDemoUsers();
      return;
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
      console.warn(`[db] PostgreSQL no disponible; reintento ${attempt}/${retries}`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  throw lastError;
}

export async function findUserByUsername(username) {
  const { rows } = await query(
    `SELECT id, username, password_hash, role
     FROM users
     WHERE username = $1`,
    [username],
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const { rows } = await query(
    `SELECT id, username, role
     FROM users
     WHERE id = $1`,
    [id],
  );
  return rows[0] || null;
}

export async function getRecentMessages(limit = 10) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 10, 50));
  const { rows } = await query(
    `SELECT m.id, m.user_id, u.username, u.role, m.text, m.created_at
     FROM messages AS m
     INNER JOIN users AS u ON u.id = m.user_id
     ORDER BY m.created_at DESC, m.id DESC
     LIMIT $1`,
    [safeLimit],
  );
  return rows.reverse();
}

export async function insertMessage(userId, text) {
  const { rows } = await query(
    `INSERT INTO messages (user_id, text)
     VALUES ($1, $2)
     RETURNING id, user_id, text, created_at`,
    [userId, text],
  );
  const message = rows[0];
  const user = await findUserById(userId);
  return { ...message, username: user.username, role: user.role };
}

function productRow(row) {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    created_by: row.created_by,
    creator_username: row.creator_username,
    created_at: row.created_at,
  };
}

export async function getProducts() {
  const { rows } = await query(
    `SELECT p.id, p.name, p.price, p.created_by, u.username AS creator_username, p.created_at
     FROM products AS p
     INNER JOIN users AS u ON u.id = p.created_by
     ORDER BY p.created_at DESC, p.id DESC`,
  );
  return rows.map(productRow);
}

export async function insertProduct({ name, price, createdBy }) {
  const { rows } = await query(
    `INSERT INTO products (name, price, created_by)
     VALUES ($1, $2, $3)
     RETURNING id, name, price, created_by, created_at`,
    [name, price, createdBy],
  );
  const [product] = rows;
  const { rows: enrichedRows } = await query(
    `SELECT p.id, p.name, p.price, p.created_by, u.username AS creator_username, p.created_at
     FROM products AS p
     INNER JOIN users AS u ON u.id = p.created_by
     WHERE p.id = $1`,
    [product.id],
  );
  return productRow(enrichedRows[0]);
}

export async function getProductById(id) {
  const { rows } = await query(
    `SELECT p.id, p.name, p.price, p.created_by, u.username AS creator_username, p.created_at
     FROM products AS p
     INNER JOIN users AS u ON u.id = p.created_by
     WHERE p.id = $1`,
    [id],
  );
  return rows[0] ? productRow(rows[0]) : null;
}

export async function updateProduct(id, { name, price }) {
  const { rows } = await query(
    `UPDATE products
     SET name = $1, price = $2
     WHERE id = $3
     RETURNING id`,
    [name, price, id],
  );
  if (!rows[0]) return null;
  return getProductById(id);
}

export async function deleteProduct(id) {
  const { rows } = await query(
    'DELETE FROM products WHERE id = $1 RETURNING id',
    [id],
  );
  return Boolean(rows[0]);
}

export async function createUser({ username, passwordHash, role }) {
  const { rows } = await query(
    `INSERT INTO users (username, password_hash, role)
     VALUES ($1, $2, $3)
     RETURNING id, username, role`,
    [username, passwordHash, role],
  );
  return rows[0];
}

export async function getUserProductStats(userId) {
  const { rows } = await query(
    `SELECT COUNT(*)::text AS product_count
     FROM products
     WHERE created_by = $1`,
    [userId],
  );
  return Number(rows[0]?.product_count || 0);
}
