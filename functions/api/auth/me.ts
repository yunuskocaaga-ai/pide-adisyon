import { Env, RequestHandler } from '../_lib/types';
import { isSessionValid } from '../_lib/session';

export const onRequestGet: RequestHandler = async ({ request, env }) => {
  const typedEnv = env as Env;
  const authenticated = await isSessionValid(request, typedEnv.SESSION_SECRET);
  return new Response(JSON.stringify({ authenticated }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
