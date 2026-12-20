import { aiMode } from '@/server/ai/providers';
import { handle } from '@/server/http';
import { getEnergy } from '@/server/limits';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<Response> {
  return handle(request, async (session) => ({ energy: await getEnergy(session.deviceId), mode: aiMode() }), {
    mutates: false,
  });
}
