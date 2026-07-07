import { Env, RequestHandler } from '../_lib/types';
import { isSessionValid } from '../_lib/session';
import { verifyPin, updatePin, logSync } from '../_lib/db';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const onRequestPost: RequestHandler = async ({ request, env }) => {
  const typedEnv = env as Env;
  const authed = await isSessionValid(request, typedEnv.SESSION_SECRET);
  if (!authed) return json({ ok: false }, 401);

  let body: { currentPin?: unknown; newPin?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid-json' }, 400);
  }

  const currentPin = typeof body.currentPin === 'string' ? body.currentPin : '';
  const newPin = typeof body.newPin === 'string' ? body.newPin : '';
  if (!currentPin || !/^\d{4,8}$/.test(newPin)) {
    return json({ ok: false, error: 'invalid-pin' }, 400);
  }

  const initialPin = typedEnv.INITIAL_LOGIN_PIN || '1234';
  const valid = await verifyPin(typedEnv.DB, currentPin, initialPin);
  if (!valid) return json({ ok: false, error: 'wrong-pin' }, 401);

  await updatePin(typedEnv.DB, newPin);
  await logSync(typedEnv.DB, 'change-pin');
  return json({ ok: true });
};
