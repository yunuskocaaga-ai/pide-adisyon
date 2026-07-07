---
name: verify
description: Build, run, and drive the Pide Adisyon POS app end-to-end in a headless browser.
---

# Verifying pide-adisyon

Next.js 15 App Router + TypeScript + Tailwind, localStorage-only persistence, no backend.

## Build & launch

```bash
npm run build        # includes type-check + lint
npm run dev          # serves http://localhost:3000 (run in background)
```

Routes: `/` (floor plan + order flow), `/admin` (PIN gate, default PIN 1234).

## Drive (Playwright)

Install Playwright in a scratch dir (not the project): `npm i playwright && npx playwright install chromium`.
Use a 390×844 mobile viewport with `hasTouch: true`. Start every run with
`localStorage.clear()` + reload — all state lives in `pide-pos-*` keys.

Flows worth driving:
1. Tap a table → add a multi-portion pide (portion sheet appears) → add a drink (adds directly) → cart total correct.
2. Reload the page → open order and note must persist.
3. "Hesabı Kapat" (confirm dialog) → table empties, sale appears once in Raporlar (StrictMode double-invoke regression: check the sale count is exactly 1).
4. Admin PIN: wrong PIN shows "Hatalı PIN"; 1234 unlocks (auth flag in sessionStorage `pide-pos-admin-auth`).
5. Edit a menu price → new orders use the new price; existing open order items keep the old price.
6. Layout editor: drag a table with `mouse.down/move/up` (pointer events, `touch-none` container), add/rename table → change shows on `/`.

## Gotchas

- Both the floor plan and the order panel render a `<main>` — scope product-card selectors to `div.grid.grid-cols-2`.
- "Ayran" text-matches "Sarımsaklı Ayran"; product card text is `Name₺price...`, so filter with `/^Ayran₺/`-style regexes.
- Bottom sheets are `div.animate-slide-up` (use `.last()`); confirm dialogs are `div[class*="z-[70]"]`.
- Currency renders as `₺1.080` (tr-TR) — strip dots before numeric asserts.
