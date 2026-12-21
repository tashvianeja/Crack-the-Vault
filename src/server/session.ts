import 'server-only';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

/**
 * Player identity: a random device id in a signed, httpOnly cookie. The browser
 * can't read or forge it, so the daily cap and rate limits can't be reset from devtools.
 */
const COOKIE = 'gsid';
const ONE_YEAR = 60 * 60 * 24 * 365;

let warned = false;

function secret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) return configured;
  // Derive a stable fallback from the storage token so sessions survive across
  // serverless instances even before SESSION_SECRET is set.
  const seed = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (process.env.VERCEL && !warned) {
    warned = true;
    console.warn('[session] SESSION_SECRET is not set. Set a long random value in the Vercel project settings.');
  }
  return createHash('sha256').update(`session:${seed ?? 'local-development-only'}`).digest('hex');
}

function sign(id: string): string {
  return createHmac('sha256', secret()).update(id).digest('base64url');
}

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export interface Session {
  deviceId: string;
  /** Set-Cookie header value when a new id was issued. */
  setCookie: string | null;
  ip: string;
}

export function getSession(request: Request): Session {
  const raw = readCookie(request.headers.get('cookie'), COOKIE);
  const ip = clientIp(request);
  if (raw) {
    const [id, signature] = raw.split('.');
    if (id && signature) {
      const expected = Buffer.from(sign(id));
      const given = Buffer.from(signature);
      if (expected.length === given.length && timingSafeEqual(expected, given)) {
        return { deviceId: id, setCookie: null, ip };
      }
    }
  }
  const id = randomUUID().replace(/-/g, '');
  // Secure whenever the page is served over HTTPS (always on Vercel). Safari drops
  // Secure cookies on plain http://localhost, so local production runs leave it off.
  const secure = isHttps(request) ? '; Secure' : '';
  const setCookie = `${COOKIE}=${id}.${sign(id)}; Path=/; Max-Age=${ONE_YEAR}; HttpOnly; SameSite=Lax${secure}`;
  return { deviceId: id, setCookie, ip };
}

function isHttps(request: Request): boolean {
  const forwarded = request.headers.get('x-forwarded-proto');
  if (forwarded) return forwarded.split(',')[0]!.trim() === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return process.env.NODE_ENV === 'production';
  }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip') ?? 'local';
}
