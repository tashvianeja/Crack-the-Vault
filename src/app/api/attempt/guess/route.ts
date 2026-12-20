import { ApiFailure, submitGuess } from '@/server/attempt';
import { handle, readJson } from '@/server/http';

export const dynamic = 'force-dynamic';

export function POST(request: Request): Promise<Response> {
  return handle(request, async (session) => {
    const body = await readJson<{ attemptId?: unknown; guess?: unknown }>(request);
    if (typeof body.attemptId !== 'string' || typeof body.guess !== 'string') throw new ApiFailure('bad_request', 400);
    return submitGuess(body.attemptId, session.deviceId, body.guess);
  });
}
