# Pide Adisyon

Mobile-first restaurant POS / adisyon app for a small pide restaurant. Next.js App Router + TypeScript + Tailwind. State lives in `localStorage` as the fast local cache, with optional Cloudflare D1 as the persistent cloud backup (see below) so data survives a cleared browser/site history.

## Run locally

```bash
npm install
npm run dev
```

`npm run dev` runs the POS app itself (floor plan, orders, admin panel) exactly as before. It does **not** run the Cloudflare Pages Functions that back the login/cloud-sync API (see "Local dev vs. full-stack dev" below) — the login screen still works via a local-only fallback PIN (`1234`) in that mode.

## Build

```bash
npm run build   # outputs static site to out/ (Next.js output: 'export')
npm run start   # preview the exported out/ directory with a static server
```

## Site-wide login

Opening `/` or `/admin` now shows a PIN gate first ("Pide Adisyon" / "Güvenli giriş gerekli"). This is separate from the existing Admin Paneli PIN — the site login protects the whole app, the admin PIN still protects the admin sections underneath it.

- Default PIN: `1234` (configurable via `INITIAL_LOGIN_PIN`, see below).
- In a real Cloudflare Pages deployment, the PIN is verified server-side by `functions/api/auth/login.ts` against a hash stored in D1, and an HttpOnly session cookie is set. Nothing about the site login can be bypassed from the browser console.
- **Local dev vs. full-stack dev**: plain `next dev` has no Pages Functions runtime, so `/api/auth/*` 404s. In that case the login screen falls back to a client-side check against the fixed PIN `1234` (stored in `lib/auth.ts` as `LOCAL_FALLBACK_PIN`) and a `localStorage` flag, purely so the POS UI stays usable while developing. This fallback never runs against a real Cloudflare deployment, where the API is always present. To exercise the *real* login + D1 sync locally, use `npm run cf:dev` (see below).

## Cloud sync (Cloudflare D1)

`localStorage` remains the source of truth for instant reads/writes — every action still writes there immediately, so the app keeps working offline exactly as before. On top of that, once logged in, the app:

1. Fetches `/api/state` once on load. If D1 already has saved data, that becomes the source of truth and overwrites the local cache. If D1 is empty but local data exists, the local data is uploaded as the initial cloud state.
2. Debounces (~800ms) a `PUT /api/state` after any state change (menu, categories, layout, orders, sales, settings).
3. Shows a small status line ("Buluta kaydedildi" / "Kaydediliyor..." / "Çevrimdışı: telefona kaydedildi" / "Bulut bağlantısı yok") near the home header and in Admin → Ayarlar.
4. Never crashes or blocks the UI if the API/D1 is unreachable — it just keeps using `localStorage` and shows the offline status.

Admin → Ayarlar also has manual **"Buluta Kaydet"** / **"Buluttan Yükle"** buttons (the latter asks for confirmation, since it overwrites the local cache) and a **"Çıkış Yap"** button that clears the session and returns to the login screen. JSON export/import in Ayarlar is unchanged and keeps working independently of cloud sync.

## Cloudflare Pages deployment

The Next.js app builds to a static export (`out/`); the API (`/api/auth/*`, `/api/state`) is served separately by Cloudflare Pages Functions in `functions/api/`, which read/write a Cloudflare D1 database. `wrangler` isn't a project dependency — the scripts below run it via `npx` on demand, so `npm install` stays small.

### One-time Cloudflare account setup

```bash
npx wrangler login                                  # authenticate the CLI
npx wrangler d1 create pide-adisyon-db              # prints a database_id
```

Copy the printed `database_id` into `wrangler.toml`'s `[[d1_databases]]` block (it ships with a `REPLACE_WITH_YOUR_D1_DATABASE_ID` placeholder).

Apply the schema:

```bash
npm run db:migrate:remote     # applies migrations/0001_init.sql to the real D1 database
npm run db:migrate:local      # applies it to the local D1 simulation used by `wrangler pages dev`
```

### Cloudflare Pages project settings

When creating the Pages project (dashboard or `wrangler pages project create`), set:

- **Build command**: `npm run build`
- **Build output directory**: `out`
- **D1 binding**: name `DB`, pointing at `pide-adisyon-db`
- **Environment variables**:
  - `INITIAL_LOGIN_PIN` — the PIN used the first time `auth_settings` is created in D1 (default `1234` if unset — change this for production).
  - `SESSION_SECRET` — a long random string used to sign session cookies. **Must be set in production**; without it, sessions are signed with a fixed development fallback, which is not safe for a public deployment. Generate one with e.g. `openssl rand -hex 32`.

### Local full-stack dev (login + D1, not just the POS UI)

```bash
cp .dev.vars.example .dev.vars   # first time only — sets local INITIAL_LOGIN_PIN/SESSION_SECRET
npm run cf:dev
```

This builds the static export and runs `wrangler pages dev out`, which serves the static files **and** the `functions/api/*` Functions together against a local D1 simulation — this is the only way to exercise the real login/session/D1 flow locally (plain `next dev` cannot run Pages Functions).

### Deploying

```bash
npm run cf:deploy
```

Builds and runs `wrangler pages deploy out`. Set `INITIAL_LOGIN_PIN` and `SESSION_SECRET` as Pages environment variables before the first deploy (dashboard → Settings → Environment variables, or `npx wrangler pages secret put SESSION_SECRET`).

## Notes on hydration warnings

This app's state lives entirely in `localStorage`, so `app/layout.tsx` wraps
the app in a `ClientOnly` boundary (`components/ClientOnly.tsx`): the server
and the very first client render show a simple "Yükleniyor..." shell, and the
real app is rendered fresh on the client right after mount. This avoids
hydration mismatches by construction rather than papering over them.

If you still see a hydration warning mentioning attributes like
`bis_skin_checked`, `bis_register`, or `__processed_*`, that is a **browser
extension** (password managers, grammar/form-fill tools, etc.) injecting
attributes into the DOM before React hydrates — not an app bug. To confirm,
reload in an incognito window or with extensions disabled.

The service worker (`public/sw.js`) is only registered in production builds.
In development, `app/layout.tsx` actively unregisters any previously
installed service worker and clears its caches, since a stale prod SW
serving old chunk hashes is a common cause of dev-mode chunk-loading errors.
