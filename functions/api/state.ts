import { Env, RequestHandler } from './_lib/types';
import { isSessionValid } from './_lib/session';
import { getAppState, setAppState, logSync } from './_lib/db';
import { isValidAppStatePayload } from './_lib/validate';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const onRequestGet: RequestHandler = async ({ request, env }) => {
  const typedEnv = env as Env;
  const authed = await isSessionValid(request, typedEnv.SESSION_SECRET);
  if (!authed) return json({ ok: false }, 401);

  const row = await getAppState(typedEnv.DB);
  if (!row) return json({ exists: false, state: null });

  try {
    const state = JSON.parse(row.payload);
    if (!isValidAppStatePayload(state)) {
      return json({ exists: false, state: null, error: 'corrupt-payload' });
    }
    return json({ exists: true, state, updatedAt: row.updated_at });
  } catch {
    return json({ exists: false, state: null, error: 'corrupt-payload' });
  }
};

export const onRequestPut: RequestHandler = async ({ request, env }) => {
  const typedEnv = env as Env;
  const authed = await isSessionValid(request, typedEnv.SESSION_SECRET);
  if (!authed) return json({ ok: false }, 401);

  let body: { state?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid-json' }, 400);
  }

  if (!isValidAppStatePayload(body.state)) {
    return json({ ok: false, error: 'invalid-state' }, 400);
  }

  const updatedAt = await setAppState(typedEnv.DB, JSON.stringify(body.state));
  await logSync(typedEnv.DB, 'save-state');
  return json({ ok: true, updatedAt });
};
