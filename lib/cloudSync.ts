import { AppData } from '@/types';
import { isValidAppData } from '@/lib/storage';

export type CloudFailureReason = 'offline' | 'unauthorized' | 'error';

export interface CloudStateResult {
  exists: boolean;
  state: AppData | null;
  updatedAt: string | null;
}

/**
 * These hit Cloudflare Pages Functions (functions/api/state.ts), which do not
 * exist under plain `next dev` — only under `wrangler pages dev` or a real
 * deployment. A thrown fetch error (not just a non-2xx status) means the
 * route itself is unreachable, so callers treat that as "offline" rather
 * than a real API error.
 */

export async function fetchCloudState(): Promise<
  { ok: true; data: CloudStateResult } | { ok: false; reason: CloudFailureReason }
> {
  let res: Response;
  try {
    res = await fetch('/api/state', { credentials: 'include' });
  } catch {
    return { ok: false, reason: 'offline' };
  }
  if (res.status === 401) return { ok: false, reason: 'unauthorized' };
  if (!res.ok) return { ok: false, reason: 'error' };

  try {
    const json = (await res.json()) as {
      exists: boolean;
      state: unknown;
      updatedAt?: string;
    };
    if (json.exists && !isValidAppData(json.state)) {
      return { ok: false, reason: 'error' };
    }
    return {
      ok: true,
      data: {
        exists: json.exists,
        state: json.exists ? (json.state as AppData) : null,
        updatedAt: json.updatedAt ?? null,
      },
    };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export async function pushCloudState(
  state: AppData
): Promise<{ ok: true; updatedAt: string } | { ok: false; reason: CloudFailureReason }> {
  let res: Response;
  try {
    res = await fetch('/api/state', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state }),
    });
  } catch {
    return { ok: false, reason: 'offline' };
  }
  if (res.status === 401) return { ok: false, reason: 'unauthorized' };
  if (!res.ok) return { ok: false, reason: 'error' };

  try {
    const json = (await res.json()) as { ok: boolean; updatedAt: string };
    return { ok: true, updatedAt: json.updatedAt };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
