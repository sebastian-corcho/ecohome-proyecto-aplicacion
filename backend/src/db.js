import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { config } from './config.js';

const { Pool } = pg;
export const pool = new Pool({ connectionString: config.databaseUrl });

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(currentDir, '..', 'db', 'schema.sql');

export function query(text, params) {
  return pool.query(text, params);
}

const demoUsers = [
  { username: 'ventas', password: 'ventas123', role: 'ventas' },
  { username: 'logistica', password: 'logistica123', role: 'logistica' },
  { username: 'soporte', password: 'soporte123', role: 'soporte' },
];

async function ensureDemoUsers() {
  for (const demoUser of demoUsers) {
    const passwordHash = await bcrypt.hash(demoUser.password, 10);
    await query(
      `INSERT INTO users (username, password_hash, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (username) DO NOTHING`,
      [demoUser.username, passwordHash, demoUser.role],
    );
  }
}

export async function initializeDatabase({ retries = 30 } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await query('SELECT 1');
      const schema = await fs.readFile(schemaPath, 'utf8');
      await query(schema);
      await ensureDemoUsers();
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
