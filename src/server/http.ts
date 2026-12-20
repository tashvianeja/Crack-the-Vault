import 'server-only';
import { S, t } from '@/content/strings';
import type { ApiError } from '@/lib/shared/types';
import { ApiFailure } from './attempt';
import { getSession, type Session } from './session';

const MAX_BODY = 4096;

export async function readJson<T>(request: Request): Promise<T> {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BODY) throw new ApiFailure('bad_request', 413);
  const text = await request.text();
  if (text.length > MAX_BODY) throw new ApiFailure('bad_request', 413);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiFailure('bad_request', 400);
  }
}

/** Same-origin check for state-changing requests. */
function checkOrigin(request: Request): void {
  const origin = request.headers.get('origin');
  if (!origin) return;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    if (host && new URL(origin).host !== host) throw new ApiFailure('forbidden', 403);
  } catch (error) {
    if (error instanceof ApiFailure) throw error;
    throw new ApiFailure('forbidden', 403);
  }
}

export function json(body: unknown, session: Session | null, status = 200): Response {
  const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  if (session?.setCookie) headers.append('Set-Cookie', session.setCookie);
  return new Response(JSON.stringify(body), { status, headers });
}

/** Wrap a route: session, origin check, and errors as in-world messages. */
export async function handle(
  request: Request,
  work: (session: Session) => Promise<unknown>,
  options: { mutates?: boolean } = { mutates: true },
): Promise<Response> {
  const session = getSession(request);
  try {
    if (options.mutates) checkOrigin(request);
    return json(await work(session), session);
  } catch (error) {
    if (error instanceof ApiFailure) {
      const body: ApiError = { error: error.code, message: t(S.errors[error.code], error.vars) };
      return json(body, session, error.status);
    }
    console.error('[api] unexpected error', error);
    const body: ApiError = { error: 'server', message: S.errors.server };
    return json(body, session, 500);
  }
}
