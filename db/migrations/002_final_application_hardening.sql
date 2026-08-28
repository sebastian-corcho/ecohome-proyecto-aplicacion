-- Endurecimiento idempotente para instalaciones heredadas de Unidad 3.
-- No elimina tablas, filas ni claves existentes.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role VARCHAR(30) NOT NULL DEFAULT 'cliente';

ALTER TABLE users
  ALTER COLUMN password_hash SET NOT NULL;

ALTER TABLE users
  ALTER COLUMN role SET DEFAULT 'cliente';

CREATE INDEX IF NOT EXISTS users_username_idx
  ON users (username);
