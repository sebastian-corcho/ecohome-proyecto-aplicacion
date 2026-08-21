import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentFile = fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFile);

dotenv.config({ path: path.join(currentDir, '..', '.env') });

const origins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5200,http://127.0.0.1:5200,http://localhost:5201,http://127.0.0.1:5201')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://ecohome:ecohome_dev@localhost:5432/ecohome',
  jwtSecret: process.env.JWT_SECRET || 'ecohome-unidad-2-local-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  frontendOrigins: origins,
};
