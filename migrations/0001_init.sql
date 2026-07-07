-- Pide Adisyon — initial D1 schema.
-- Single-user app: the whole client-side state is stored as one JSON blob
-- rather than normalized into many relational tables (see AppData in
-- types/index.ts for the payload shape).

CREATE TABLE IF NOT EXISTS app_state (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_settings (
  id TEXT PRIMARY KEY,
  pin_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_log (
  id TEXT PRIMARY KEY,
  action TEXT,
  created_at TEXT
);
