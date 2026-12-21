import 'server-only';

/**
 * Server-side key/value storage. Free serverless functions forget everything
 * between requests, so attempts, daily counters, rate limits and stats live here.
 *
 * - Upstash Redis (free tier) when KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/TOKEN are set
 * - an in-memory store otherwise (local play and tests)
 */
export interface KVStore {
  readonly kind: 'memory' | 'upstash';
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Increment a counter, optionally setting its expiry. Returns the new value. */
  incr(key: string, by?: number, ttlSeconds?: number): Promise<number>;
  /** Read many counters at once (missing keys read as 0). */
  counters(keys: string[]): Promise<number[]>;
  /** Push to the front of a list and keep only the newest `max` entries. */
  pushCapped(key: string, value: string, max: number, ttlSeconds?: number): Promise<void>;
  list(key: string): Promise<string[]>;
  /** Approximate unique counting (HyperLogLog on Redis, a Set in memory). */
  addUnique(key: string, member: string): Promise<void>;
  countUnique(key: string): Promise<number>;
}

interface MemoryEntry {
  value: unknown;
  expiresAt: number | null;
}

class MemoryStore implements KVStore {
  readonly kind = 'memory' as const;
  private data = new Map<string, MemoryEntry>();

  private read(key: string): MemoryEntry | undefined {
    const entry = this.data.get(key);
    if (entry && entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  private write(key: string, value: unknown, ttlSeconds?: number, keepTtl = false): void {
    const previous = this.read(key);
    const expiresAt = ttlSeconds
      ? Date.now() + ttlSeconds * 1000
      : keepTtl && previous
        ? previous.expiresAt
        : null;
    this.data.set(key, { value, expiresAt });
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.read(key);
    return entry ? (structuredClone(entry.value) as T) : null;
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    this.write(key, structuredClone(value), ttlSeconds);
  }

  async del(key: string): Promise<void> {
    this.data.delete(key);
  }

  async incr(key: string, by = 1, ttlSeconds?: number): Promise<number> {
    const current = Number(this.read(key)?.value ?? 0);
    const next = current + by;
    this.write(key, next, ttlSeconds, true);
    return next;
  }

  async counters(keys: string[]): Promise<number[]> {
    return keys.map((key) => Number(this.read(key)?.value ?? 0));
  }

  async pushCapped(key: string, value: string, max: number, ttlSeconds?: number): Promise<void> {
    const current = (this.read(key)?.value as string[] | undefined) ?? [];
    this.write(key, [value, ...current].slice(0, max), ttlSeconds, true);
  }

  async list(key: string): Promise<string[]> {
    return [...((this.read(key)?.value as string[] | undefined) ?? [])];
  }

  async addUnique(key: string, member: string): Promise<void> {
    const current = (this.read(key)?.value as Set<string> | undefined) ?? new Set<string>();
    current.add(member);
    this.write(key, current, undefined, true);
  }

  async countUnique(key: string): Promise<number> {
    return ((this.read(key)?.value as Set<string> | undefined) ?? new Set()).size;
  }
}

type RedisValue = string | number | null | RedisValue[];

class UpstashStore implements KVStore {
  readonly kind = 'upstash' as const;
  constructor(
    private url: string,
    private token: string,
  ) {}

  private async pipeline(commands: (string | number)[][]): Promise<RedisValue[]> {
    const response = await fetch(`${this.url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Storage request failed (${response.status})`);
    const results = (await response.json()) as { result?: RedisValue; error?: string }[];
    return results.map((r) => {
      if (r.error) throw new Error(`Storage error: ${r.error}`);
      return r.result ?? null;
    });
  }

  async get<T>(key: string): Promise<T | null> {
    const [value] = await this.pipeline([['GET', key]]);
    if (value === null || value === undefined) return null;
    return JSON.parse(String(value)) as T;
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const command: (string | number)[] = ['SET', key, JSON.stringify(value)];
    if (ttlSeconds) command.push('EX', ttlSeconds);
    await this.pipeline([command]);
  }

  async del(key: string): Promise<void> {
    await this.pipeline([['DEL', key]]);
  }

  async incr(key: string, by = 1, ttlSeconds?: number): Promise<number> {
    const commands: (string | number)[][] = [['INCRBY', key, by]];
    // Counters with a TTL are bucketed by minute or day in their key, so refreshing the TTL is harmless.
    if (ttlSeconds) commands.push(['EXPIRE', key, ttlSeconds]);
    const [value] = await this.pipeline(commands);
    return Number(value);
  }

  async counters(keys: string[]): Promise<number[]> {
    if (keys.length === 0) return [];
    const [values] = await this.pipeline([['MGET', ...keys]]);
    return (values as RedisValue[]).map((v) => Number(v ?? 0));
  }

  async pushCapped(key: string, value: string, max: number, ttlSeconds?: number): Promise<void> {
    const commands: (string | number)[][] = [
      ['LPUSH', key, value],
      ['LTRIM', key, 0, max - 1],
    ];
    if (ttlSeconds) commands.push(['EXPIRE', key, ttlSeconds]);
    await this.pipeline(commands);
  }

  async list(key: string): Promise<string[]> {
    const [values] = await this.pipeline([['LRANGE', key, 0, -1]]);
    return ((values as RedisValue[]) ?? []).map(String);
  }

  async addUnique(key: string, member: string): Promise<void> {
    await this.pipeline([['PFADD', key, member]]);
  }

  async countUnique(key: string): Promise<number> {
    const [value] = await this.pipeline([['PFCOUNT', key]]);
    return Number(value ?? 0);
  }
}

const globalStore = globalThis as unknown as { __gameStore?: KVStore };

export function getStore(): KVStore {
  if (globalStore.__gameStore) return globalStore.__gameStore;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    globalStore.__gameStore = new UpstashStore(url, token);
  } else {
    if (process.env.VERCEL) {
      console.warn(
        '[storage] No Upstash credentials found. Using in-memory storage, which loses attempts between serverless instances. Connect Upstash in the Vercel Storage tab.',
      );
    }
    globalStore.__gameStore = new MemoryStore();
  }
  return globalStore.__gameStore;
}

/** Test helper: start from an empty in-memory store. */
export function resetMemoryStore(): KVStore {
  globalStore.__gameStore = new MemoryStore();
  return globalStore.__gameStore;
}
