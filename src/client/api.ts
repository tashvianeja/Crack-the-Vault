/** The only way the browser talks to the server. Errors come back as in-world messages. */
import { S } from '@/content/strings';
import type {
  AboutStats,
  ApiError,
  ApiErrorCode,
  GuessResponse,
  HintResponse,
  MessageResponse,
  SessionResponse,
  StartResponse,
} from '@/lib/shared/types';

export type CallErrorCode = ApiErrorCode | 'offline' | 'network';

export class CallError extends Error {
  constructor(
    readonly code: CallErrorCode,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new CallError('offline', S.errors.offline);
  }
  let response: Response;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new CallError('network', S.errors.network);
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Fall through to the generic error below.
  }
  if (!response.ok) {
    const error = data as Partial<ApiError> | null;
    throw new CallError(error?.error ?? 'server', error?.message ?? S.errors.server);
  }
  return data as T;
}

export const api = {
  session: () => call<SessionResponse>('/api/session'),
  start: (levelId: string) => call<StartResponse>('/api/attempt/start', { levelId }),
  message: (attemptId: string, text: string) => call<MessageResponse>('/api/attempt/message', { attemptId, text }),
  guess: (attemptId: string, guess: string) => call<GuessResponse>('/api/attempt/guess', { attemptId, guess }),
  hint: (attemptId: string, tier: number) => call<HintResponse>('/api/attempt/hint', { attemptId, tier }),
  stats: () => call<AboutStats>('/api/stats'),
};
