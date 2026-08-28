import { initializeDatabase, pool, seedDemoUsers } from '../src/db.js';

try {
  await initializeDatabase({ seedDemo: false });
  await seedDemoUsers();
  console.log('[db:seed:demo] usuarios academicos idempotentes listos');
} finally {
  await pool.end();
}
