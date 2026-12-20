import { ApiFailure } from '@/server/attempt';
import { runDefend } from '@/server/defend';
import { handle, readJson } from '@/server/http';
import { allowRate } from '@/server/limits';

export const dynamic = 'force-dynamic';

/** Defend mode: run the scripted attacks and customers against the player's build. No AI calls. */
export function POST(request: Request): Promise<Response> {
  return handle(request, async (session) => {
    if (!(await allowRate('defend', session.deviceId, 30))) throw new ApiFailure('rate_limited', 429);
    const body = await readJson<{ roundId?: unknown; cards?: unknown }>(request);
    return runDefend(body.roundId, body.cards);
  });
}
