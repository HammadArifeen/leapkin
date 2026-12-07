/**
 * The subset of the Devvit Redis client that Leapkin uses (strings, hashes,
 * sorted sets; Devvit Redis has no lists or sets). `redis` from
 * `@devvit/web/server` satisfies it; `memoryStore()` is an in-memory copy for
 * tests.
 */

export type ZMember = { member: string; score: number };

export type Store = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  incrBy(key: string, value: number): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hMGet(key: string, fields: string[]): Promise<(string | null)[]>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, fieldValues: { [field: string]: string }): Promise<number>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  zAdd(key: string, ...members: ZMember[]): Promise<number>;
  zScore(key: string, member: string): Promise<number | undefined>;
  /** Ascending rank (0 = lowest score). */
  zRank(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
  /** By rank, inclusive indexes; `reverse` puts the highest score first. */
  zRange(
    key: string,
    start: number,
    stop: number,
    options: { by: 'rank'; reverse?: boolean }
  ): Promise<ZMember[]>;
  zRemRangeByScore(key: string, min: number, max: number): Promise<number>;
};

type Entry =
  | { kind: 'string'; value: string }
  | { kind: 'hash'; value: Map<string, string> }
  | { kind: 'zset'; value: Map<string, number> };

/** In-memory Store for tests. `expire` is recorded but keys never expire. */
export const memoryStore = (): Store & { keys(): string[]; ttl(key: string): number | undefined } => {
  const data = new Map<string, Entry>();
  const ttls = new Map<string, number>();

  const str = (key: string): string | undefined => {
    const e = data.get(key);
    if (!e) return undefined;
    if (e.kind !== 'string') throw new Error(`WRONGTYPE ${key}`);
    return e.value;
  };
  const hash = (key: string, create: boolean): Map<string, string> | undefined => {
    const e = data.get(key);
    if (!e) {
      if (!create) return undefined;
      const value = new Map<string, string>();
      data.set(key, { kind: 'hash', value });
      return value;
    }
    if (e.kind !== 'hash') throw new Error(`WRONGTYPE ${key}`);
    return e.value;
  };
  const zset = (key: string, create: boolean): Map<string, number> | undefined => {
    const e = data.get(key);
    if (!e) {
      if (!create) return undefined;
      const value = new Map<string, number>();
      data.set(key, { kind: 'zset', value });
      return value;
    }
    if (e.kind !== 'zset') throw new Error(`WRONGTYPE ${key}`);
    return e.value;
  };
  const sorted = (key: string): ZMember[] =>
    [...(zset(key, false) ?? new Map<string, number>()).entries()]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => a.score - b.score || (a.member < b.member ? -1 : a.member > b.member ? 1 : 0));

  return {
    keys: () => [...data.keys()],
    ttl: (key) => ttls.get(key),
    async get(key) {
      return str(key);
    },
    async set(key, value) {
      data.set(key, { kind: 'string', value });
      return 'OK';
    },
    async del(...keys) {
      for (const k of keys) {
        data.delete(k);
        ttls.delete(k);
      }
    },
    async incrBy(key, value) {
      const next = Number(str(key) ?? '0') + value;
      data.set(key, { kind: 'string', value: String(next) });
      return next;
    },
    async expire(key, seconds) {
      if (data.has(key)) ttls.set(key, seconds);
    },
    async hGet(key, field) {
      return hash(key, false)?.get(field);
    },
    async hMGet(key, fields) {
      const h = hash(key, false);
      return fields.map((f) => h?.get(f) ?? null);
    },
    async hGetAll(key) {
      return Object.fromEntries(hash(key, false) ?? []);
    },
    async hSet(key, fieldValues) {
      const h = hash(key, true)!;
      let added = 0;
      for (const [f, v] of Object.entries(fieldValues)) {
        if (!h.has(f)) added++;
        h.set(f, v);
      }
      return added;
    },
    async hIncrBy(key, field, value) {
      const h = hash(key, true)!;
      const next = Number(h.get(field) ?? '0') + value;
      h.set(field, String(next));
      return next;
    },
    async zAdd(key, ...members) {
      const z = zset(key, true)!;
      let added = 0;
      for (const m of members) {
        if (!z.has(m.member)) added++;
        z.set(m.member, m.score);
      }
      return added;
    },
    async zScore(key, member) {
      return zset(key, false)?.get(member);
    },
    async zRank(key, member) {
      const i = sorted(key).findIndex((m) => m.member === member);
      return i < 0 ? undefined : i;
    },
    async zCard(key) {
      return zset(key, false)?.size ?? 0;
    },
    async zRange(key, start, stop, options) {
      const all = sorted(key);
      if (options.reverse) all.reverse();
      const n = all.length;
      const from = start < 0 ? Math.max(0, n + start) : start;
      const to = stop < 0 ? n + stop : Math.min(stop, n - 1);
      return to < from ? [] : all.slice(from, to + 1);
    },
    async zRemRangeByScore(key, min, max) {
      const z = zset(key, false);
      if (!z) return 0;
      let removed = 0;
      for (const [m, s] of [...z.entries()]) {
        if (s >= min && s <= max) {
          z.delete(m);
          removed++;
        }
      }
      return removed;
    },
  };
};
