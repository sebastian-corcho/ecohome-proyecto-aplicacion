-- Migración idempotente para bases de datos creadas durante la Unidad 2.
-- No elimina ni modifica users/messages ni sus datos existentes.
CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS products_created_by_idx
  ON products (created_by);

CREATE INDEX IF NOT EXISTS products_created_at_idx
  ON products (created_at DESC, id DESC);
