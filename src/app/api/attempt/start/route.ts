import { ApiFailure, startAttempt } from '@/server/attempt';
import { handle, readJson } from '@/server/http';

export const dynamic = 'force-dynamic';

export function POST(request: Request): Promise<Response> {
  return handle(request, async (session) => {
    const body = await readJson<{ levelId?: unknown; patch?: unknown; twist?: unknown }>(request);
    if (typeof body.levelId !== 'string') throw new ApiFailure('bad_request', 400);
    return startAttempt(body.levelId, session.deviceId, session.ip, { patch: body.patch, twist: body.twist });
  });
}
