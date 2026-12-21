import { aiCoreStatus } from '@/server/ai/core';
import { aiMode } from '@/server/ai/providers';
import { handle } from '@/server/http';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<Response> {
  return handle(request, async (session) => ({ mode: aiMode(), ai: await aiCoreStatus(session.deviceId) }), {
    mutates: false,
  });
}
