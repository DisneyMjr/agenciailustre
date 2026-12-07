CREATE TABLE client_logos (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  href TEXT,
  object_key TEXT NOT NULL UNIQUE,
  position INTEGER NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 9999),
  visible INTEGER NOT NULL DEFAULT 0 CHECK (visible IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX client_logos_public_order ON client_logos (visible, position, id);
