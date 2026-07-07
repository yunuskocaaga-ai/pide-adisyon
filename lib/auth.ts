/**
 * Site-wide login is normally verified server-side by the Cloudflare Pages
 * Functions in functions/api/auth/*, which check an HttpOnly session cookie
 * against D1. Those functions only run under `wrangler pages dev` or a real
 * Cloudflare deployment — under plain `next dev` (no Pages Functions runtime)
 * every request to /api/auth/* 404s. LOCAL_FALLBACK_PIN lets the app still be
 * usable in that case: if the auth API is unreachable, the gate falls back to
 * checking this PIN against a localStorage flag instead of a cookie. This
 * fallback never runs in a real Cloudflare deployment, where the API is
 * always present.
 */
export const LOCAL_FALLBACK_PIN = '1234';
export const LOCAL_AUTH_FLAG_KEY = 'pide-pos-site-auth-local';
