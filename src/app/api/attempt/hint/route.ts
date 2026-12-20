import { ApiFailure, buyHint } from '@/server/attempt';
import { handle, readJson } from '@/server/http';

export const dynamic = 'force-dynamic';

export function POST(request: Request): Promise<Response> {
  return handle(request, async (session) => {
    const body = await readJson<{ attemptId?: unknown; tier?: unknown }>(request);
    if (typeof body.attemptId !== 'string' || typeof body.tier !== 'number') throw new ApiFailure('bad_request', 400);
    return buyHint(body.attemptId, session.deviceId, body.tier);
  });
}
