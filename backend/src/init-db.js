import { initializeDatabase, pool } from './db.js';

try {
  await initializeDatabase({ seedDemo: false });
  console.log('[db] esquema y migraciones listos');
} finally {
  await pool.end();
}
