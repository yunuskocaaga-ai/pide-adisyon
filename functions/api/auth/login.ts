import { Env, RequestHandler } from '../_lib/types';
import { verifyPin, logSync } from '../_lib/db';
import { createSessionCookie } from '../_lib/session';

function json(body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

export const onRequestPost: RequestHandler = async ({ request, env }) => {
  const typedEnv = env as Env;

  let body: { pin?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'invalid-json' }, 400);
  }

  const pin = typeof body.pin === 'string' ? body.pin : '';
  if (!pin) return json({ ok: false, error: 'missing-pin' }, 400);

  const initialPin = typedEnv.INITIAL_LOGIN_PIN || '1234';
  const valid = await verifyPin(typedEnv.DB, pin, initialPin);
  if (!valid) return json({ ok: false }, 401);

  const isHttps = new URL(request.url).protocol === 'https:';
  const cookie = await createSessionCookie(typedEnv.SESSION_SECRET, isHttps);
  await logSync(typedEnv.DB, 'login');
  return json({ ok: true }, 200, { 'Set-Cookie': cookie });
};
