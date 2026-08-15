import { initializeDatabase, pool } from './db.js';

try {
  await initializeDatabase();
  console.log('[db] esquema y usuarios demo listos');
} finally {
  await pool.end();
}
