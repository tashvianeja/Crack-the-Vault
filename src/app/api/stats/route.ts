import { aboutStats } from '@/server/analytics';
import { handle } from '@/server/http';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<Response> {
  return handle(request, () => aboutStats(), { mutates: false });
}
