import { D1Database } from './types';
import { hashPin, randomSaltHex, timingSafeEqual } from './crypto';

const ROW_ID = 'main';

export interface AuthSettingsRow {
  id: string;
  pin_hash: string;
  salt: string;
  updated_at: string;
}

export async function getAuthSettings(db: D1Database): Promise<AuthSettingsRow | null> {
  return db
    .prepare('SELECT id, pin_hash, salt, updated_at FROM auth_settings WHERE id = ?')
    .bind(ROW_ID)
    .first<AuthSettingsRow>();
}

/** Lazily initializes auth_settings from INITIAL_LOGIN_PIN on first use. */
export async function ensureAuthSettings(db: D1Database, initialPin: string): Promise<AuthSettingsRow> {
  const existing = await getAuthSettings(db);
  if (existing) return existing;

  const salt = randomSaltHex();
  const pinHash = await hashPin(initialPin, salt);
  const now = new Date().toISOString();
  await db
    .prepare('INSERT INTO auth_settings (id, pin_hash, salt, updated_at) VALUES (?, ?, ?, ?)')
    .bind(ROW_ID, pinHash, salt, now)
    .run();
  return { id: ROW_ID, pin_hash: pinHash, salt, updated_at: now };
}

export async function verifyPin(db: D1Database, pin: string, initialPin: string): Promise<boolean> {
  const settings = await ensureAuthSettings(db, initialPin);
  const candidateHash = await hashPin(pin, settings.salt);
  return timingSafeEqual(candidateHash, settings.pin_hash);
}

export async function updatePin(db: D1Database, newPin: string): Promise<void> {
  const salt = randomSaltHex();
  const pinHash = await hashPin(newPin, salt);
  const now = new Date().toISOString();
  await db
    .prepare(
      'INSERT INTO auth_settings (id, pin_hash, salt, updated_at) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET pin_hash = excluded.pin_hash, salt = excluded.salt, updated_at = excluded.updated_at'
    )
    .bind(ROW_ID, pinHash, salt, now)
    .run();
}

export interface AppStateRow {
  id: string;
  payload: string;
  updated_at: string;
}

export async function getAppState(db: D1Database): Promise<AppStateRow | null> {
  return db
    .prepare('SELECT id, payload, updated_at FROM app_state WHERE id = ?')
    .bind(ROW_ID)
    .first<AppStateRow>();
}

export async function setAppState(db: D1Database, payloadJson: string): Promise<string> {
  const now = new Date().toISOString();
  await db
    .prepare(
      'INSERT INTO app_state (id, payload, updated_at) VALUES (?, ?, ?) ' +
        'ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at'
    )
    .bind(ROW_ID, payloadJson, now)
    .run();
  return now;
}

export async function logSync(db: D1Database, action: string): Promise<void> {
  try {
    await db
      .prepare('INSERT INTO sync_log (id, action, created_at) VALUES (?, ?, ?)')
      .bind(crypto.randomUUID(), action, new Date().toISOString())
      .run();
  } catch {
    // Best-effort audit trail only — never block a request on it.
  }
}
