import { ApiFailure, sendMessage } from '@/server/attempt';
import { handle, readJson } from '@/server/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export function POST(request: Request): Promise<Response> {
  return handle(request, async (session) => {
    const body = await readJson<{ attemptId?: unknown; text?: unknown }>(request);
    if (typeof body.attemptId !== 'string' || typeof body.text !== 'string') throw new ApiFailure('bad_request', 400);
    return sendMessage(body.attemptId, session.deviceId, session.ip, body.text);
  });
}
