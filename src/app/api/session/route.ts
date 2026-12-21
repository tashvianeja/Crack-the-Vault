import { aiMode } from '@/server/ai/providers';
import { handle } from '@/server/http';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<Response> {
  return handle(request, async () => ({ mode: aiMode() }), {
    mutates: false,
  });
}
