import { RequestHandler } from '../_lib/types';
import { clearSessionCookie } from '../_lib/session';

export const onRequestPost: RequestHandler = async ({ request }) => {
  const isHttps = new URL(request.url).protocol === 'https:';
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': clearSessionCookie(isHttps),
    },
  });
};
