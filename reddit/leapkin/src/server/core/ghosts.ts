import type { CharacterId, GhostTrack } from '../../shared/api.ts';
import { DEFAULT_CHARACTER, isCharacterId } from '../../shared/characters.ts';
import { parseRecord } from './json.ts';
import { DAY_SECONDS, keys } from './keys.ts';
import { dayBoard, topIds } from './leaderboard.ts';
import type { Store } from './store.ts';

export const MAX_GHOSTS = 4;
export const MAX_STAMPS = 200;
const GHOST_TTL = 30 * DAY_SECONDS;
const FILL_DAYS = 3;

export type StoredGhost = {
  name: string;
  character: CharacterId;
  track: string;
  score: number;
  timeMs: number;
};

/** Stores the user's best run of the day (call only when the day's best improved). */
export const saveGhost = async (store: Store, day: number, userId: string, g: StoredGhost): Promise<void> => {
  await store.hSet(keys.ghosts(day), { [userId]: JSON.stringify(g) });
  await store.expire(keys.ghosts(day), GHOST_TTL);
};

export const touchRecent = async (store: Store, day: number, userId: string, nowMs: number): Promise<void> => {
  await store.zAdd(keys.recent(day), { member: userId, score: nowMs });
  await store.expire(keys.recent(day), GHOST_TTL);
};

const loadGhost = async (store: Store, day: number, userId: string): Promise<StoredGhost | null> => {
  const g = parseRecord(await store.hGet(keys.ghosts(day), userId));
  if (!g || typeof g.track !== 'string' || !g.track) return null;
  return {
    name: typeof g.name === 'string' ? g.name : 'someone',
    character: isCharacterId(g.character) ? g.character : DEFAULT_CHARACTER,
    track: g.track,
    score: typeof g.score === 'number' ? g.score : 0,
    timeMs: typeof g.timeMs === 'number' ? g.timeMs : 0,
  };
};

/**
 * Up to 4 ghosts for `day`: the top run, the rival (the run just above the
 * viewer's best, or the last place if they have none), and 2 recent runs;
 * never the viewer, never the same player twice. Empty seats are filled with
 * the best runs of days N-1..N-3, tagged `#<day>`.
 */
export const pickGhosts = async (store: Store, day: number, viewerId: string | null): Promise<GhostTrack[]> => {
  const out: GhostTrack[] = [];
  const used = new Set<string>();
  if (viewerId) used.add(viewerId);

  const add = async (userId: string | undefined, fromDay: number, tag: string): Promise<boolean> => {
    if (!userId || used.has(userId) || out.length >= MAX_GHOSTS) return false;
    const g = await loadGhost(store, fromDay, userId);
    if (!g) return false;
    used.add(userId);
    out.push({ name: g.name, character: g.character, track: g.track, score: g.score, tag });
    return true;
  };

  const board = dayBoard(day);
  const [topId] = await topIds(store, board, 0, 0);
  await add(topId, day, 'TOP');

  const total = await store.zCard(board.board);
  if (total > 0) {
    const asc = viewerId ? await store.zRank(board.board, viewerId) : undefined;
    // Index in best-first order of the run just above the viewer (or last place).
    const rivalIdx = asc === undefined ? total - 1 : total - 1 - asc - 1;
    if (rivalIdx >= 0) {
      const [rivalId] = await topIds(store, board, rivalIdx, rivalIdx);
      await add(rivalId, day, 'RIVAL');
    }
  }

  const recent = await store.zRange(keys.recent(day), 0, 7, { by: 'rank', reverse: true });
  let recentAdded = 0;
  for (const r of recent) {
    if (recentAdded >= 2) break;
    if (await add(r.member, day, 'RECENT')) recentAdded++;
  }

  for (let d = day - 1; d >= day - FILL_DAYS && d >= 1 && out.length < MAX_GHOSTS; d--) {
    for (const id of await topIds(store, dayBoard(d), 0, MAX_GHOSTS - 1)) {
      await add(id, d, `#${d}`);
    }
  }
  return out;
};

/** Death stamps: a ring buffer of the latest 200 per day. */
export const addStamp = async (store: Store, day: number, x: number, y: number): Promise<void> => {
  const n = await store.incrBy(keys.stampCount(day), 1);
  await store.hSet(keys.stamps(day), { [String((n - 1) % MAX_STAMPS)]: `${Math.round(x)},${Math.round(y)}` });
  await store.expire(keys.stamps(day), GHOST_TTL);
  await store.expire(keys.stampCount(day), GHOST_TTL);
};

export const getStamps = async (store: Store, day: number): Promise<[number, number][]> => {
  const all = (await store.hGetAll(keys.stamps(day))) ?? {};
  const out: [number, number][] = [];
  for (const v of Object.values(all)) {
    const [x, y] = v.split(',').map(Number);
    if (Number.isFinite(x) && Number.isFinite(y)) out.push([x!, y!]);
  }
  return out;
};
