/** The only way the browser talks to the server. Errors come back as in-world messages. */
import { S } from '@/content/strings';
import type {
  DefendResult,
  AboutStats,
  ApiError,
  ApiErrorCode,
  GuessResponse,
  HintResponse,
  MessageResponse,
  SessionResponse,
  StartResponse,
  TwistId,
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

/**
 * The device cookie is set by the first response that lacks one. Two requests
 * racing without it would get two device ids, and the attempt started by one
 * would refuse messages from the other. So the session call runs first, once,
 * and every other call waits for it.
 */
let sessionCall: Promise<SessionResponse> | null = null;

function session(): Promise<SessionResponse> {
  const pending = call<SessionResponse>('/api/session');
  sessionCall = pending.catch((error: unknown) => {
    sessionCall = null;
    throw error;
  });
  return pending;
}

async function afterSession<T>(path: string, body?: unknown): Promise<T> {
  try {
    await (sessionCall ?? session());
  } catch {
    // The call below reports the real problem (offline, server down) in its own words.
  }
  return call<T>(path, body);
}

export const api = {
  session,
  start: (levelId: string, patch: string[] = [], twist: TwistId | null = null) =>
    afterSession<StartResponse>('/api/attempt/start', { levelId, patch, ...(twist ? { twist } : {}) }),
  message: (attemptId: string, text: string) => afterSession<MessageResponse>('/api/attempt/message', { attemptId, text }),
  guess: (attemptId: string, guess: string) => afterSession<GuessResponse>('/api/attempt/guess', { attemptId, guess }),
  defend: (roundId: string, cards: string[]) => afterSession<DefendResult>('/api/defend', { roundId, cards }),
  hint: (attemptId: string, tier: number) => afterSession<HintResponse>('/api/attempt/hint', { attemptId, tier }),
  stats: () => afterSession<AboutStats>('/api/stats'),
  /** The guard core and AI mode again, e.g. once a countdown runs out. */
  status: () => afterSession<SessionResponse>('/api/session'),
};
