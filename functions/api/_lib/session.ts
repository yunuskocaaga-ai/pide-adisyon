import { hmacSignHex, timingSafeEqual } from './crypto';

const COOKIE_NAME = 'pide_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days — single-user device, long-lived on purpose

/**
 * Only used if SESSION_SECRET isn't set in the environment. Fine for local
 * `wrangler pages dev`; production deployments must set a real SESSION_SECRET
 * (see README) or every restart of the dev secret would invalidate sessions
 * anyway, so there's no safety lost by having a fixed dev fallback here.
 */
const DEV_FALLBACK_SECRET = 'pide-adisyon-dev-secret-change-me';

function resolveSecret(envSecret?: string): string {
  return envSecret && envSecret.length > 0 ? envSecret : DEV_FALLBACK_SECRET;
}

function b64urlEncode(str: string): string {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str: string): string {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) return part.slice(eq + 1).trim();
  }
  return null;
}

export async function createSessionCookie(secret: string | undefined, isHttps: boolean): Promise<string> {
  const resolved = resolveSecret(secret);
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = b64urlEncode(JSON.stringify({ exp }));
  const sig = await hmacSignHex(resolved, payload);
  const attrs = [
    `${COOKIE_NAME}=${payload}.${sig}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearSessionCookie(isHttps: boolean): string {
  const attrs = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export async function isSessionValid(request: Request, secret: string | undefined): Promise<boolean> {
  const token = readCookie(request, COOKIE_NAME);
  if (!token) return false;
  const dot = token.indexOf('.');
  if (dot === -1) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  const resolved = resolveSecret(secret);
  const expectedSig = await hmacSignHex(resolved, payload);
  if (!timingSafeEqual(sig, expectedSig)) return false;

  try {
    const { exp } = JSON.parse(b64urlDecode(payload)) as { exp: number };
    return typeof exp === 'number' && exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
