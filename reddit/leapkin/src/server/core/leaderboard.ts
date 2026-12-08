import type { CharacterId, LeaderboardEntry, RunMode, RunResult } from '../../shared/api.ts';
import { DEFAULT_CHARACTER, isCharacterId } from '../../shared/characters.ts';
import { parseRecord } from './json.ts';
import { keys } from './keys.ts';
import type { Store } from './store.ts';

const SLOTS = 1e7;
const MAX_TIME = SLOTS - 1;

/** gems first, then shorter time: gems * 1e7 + (1e7 - 1 - min(timeMs, 1e7 - 1)). */
export const packScore = (gems: number, timeMs: number): number =>
  gems * SLOTS + (MAX_TIME - Math.min(Math.max(0, Math.round(timeMs)), MAX_TIME));

export const unpackScore = (packed: number): RunResult => {
  const score = Math.floor(packed / SLOTS);
  return { score, timeMs: MAX_TIME - (packed - score * SLOTS) };
};

const GOAL_SLOT = 1e10;
const MAX_DAY_GEMS = 999;

/**
 * Day boards rank by the day's stat first, then gems, then shorter time:
 * goal * 1e10 + packScore(gems, timeMs). Runs saved before stats existed
 * read back with goal 0.
 */
export const packDay = (goal: number, gems: number, timeMs: number): number =>
  Math.max(0, Math.round(goal)) * GOAL_SLOT + packScore(Math.min(Math.max(0, gems), MAX_DAY_GEMS), timeMs);

export const unpackDay = (packed: number): RunResult => {
  const goal = Math.floor(packed / GOAL_SLOT);
  return { ...unpackScore(packed - goal * GOAL_SLOT), goal };
};

/**
 * Drift boards rank bugs squashed, then the LONGER run (lasting wins, unlike
 * hop): kills * 1e7 + min(timeMs, 1e7 - 1).
 */
export const packDrift = (kills: number, timeMs: number): number =>
  Math.max(0, Math.round(kills)) * SLOTS + Math.min(Math.max(0, Math.round(timeMs)), MAX_TIME);

export const unpackDrift = (packed: number): RunResult => {
  const score = Math.floor(packed / SLOTS);
  return { score, timeMs: packed - score * SLOTS };
};

/** Share (0..100) of the other players on the board this rank is ahead of. */
export const percentileFor = (rank: number, total: number): number =>
  total <= 1 ? 100 : Math.round(((total - rank) / (total - 1)) * 100);

export type BoardMeta = {
  name: string;
  character: CharacterId;
  snoovatarUrl: string;
  day: number;
};

/**
 * How a board's scores are packed: `'goal'` = `packDay` (hop day boards),
 * `'gems'` = `packScore` (hop all-time), `'drift'` = `packDrift` (the drift and brawl boards).
 */
export type BoardPacking = 'goal' | 'gems' | 'drift';

export type Board = { board: string; meta: string; withDay: boolean; packing: BoardPacking };

export const dayBoard = (day: number): Board => ({
  board: keys.dayBoard(day),
  meta: keys.dayMeta(day),
  withDay: false,
  packing: 'goal',
});

export const allTimeBoard = (): Board => ({
  board: keys.allBoard(),
  meta: keys.allMeta(),
  withDay: true,
  packing: 'gems',
});

export const driftDayBoard = (day: number): Board => ({
  board: keys.driftDayBoard(day),
  meta: keys.driftDayMeta(day),
  withDay: false,
  packing: 'drift',
});

export const driftAllTimeBoard = (): Board => ({
  board: keys.driftAllBoard(),
  meta: keys.driftAllMeta(),
  withDay: true,
  packing: 'drift',
});

export const brawlDayBoard = (day: number): Board => ({
  board: keys.brawlDayBoard(day),
  meta: keys.brawlDayMeta(day),
  withDay: false,
  packing: 'drift',
});

export const brawlAllTimeBoard = (): Board => ({
  board: keys.brawlAllBoard(),
  meta: keys.brawlAllMeta(),
  withDay: true,
  packing: 'drift',
});

/** The day board a mode's runs rank on. */
export const dayBoardFor = (mode: RunMode, day: number): Board =>
  mode === 'drift' ? driftDayBoard(day) : mode === 'brawl' ? brawlDayBoard(day) : dayBoard(day);

export const allTimeBoardFor = (mode: RunMode): Board =>
  mode === 'drift' ? driftAllTimeBoard() : mode === 'brawl' ? brawlAllTimeBoard() : allTimeBoard();

const unpackFor = (b: Board, packed: number): RunResult =>
  b.packing === 'goal' ? unpackDay(packed) : b.packing === 'drift' ? unpackDrift(packed) : unpackScore(packed);

/** Keeps the user's best run on the board. Returns true if this run is the new best. */
export const submitToBoard = async (
  store: Store,
  b: Board,
  userId: string,
  packed: number,
  meta: BoardMeta
): Promise<boolean> => {
  const prev = await store.zScore(b.board, userId);
  if (prev !== undefined && prev >= packed) return false;
  await store.zAdd(b.board, { member: userId, score: packed });
  await store.hSet(b.meta, { [userId]: JSON.stringify(meta) });
  return true;
};

/** 1-based rank (best first), or null when not on the board. */
export const rankOf = async (store: Store, b: Board, userId: string | null): Promise<number | null> => {
  if (!userId) return null;
  const asc = await store.zRank(b.board, userId);
  if (asc === undefined) return null;
  const total = await store.zCard(b.board);
  return total - asc;
};

export const bestOf = async (store: Store, b: Board, userId: string | null): Promise<RunResult | null> => {
  if (!userId) return null;
  const packed = await store.zScore(b.board, userId);
  return packed === undefined ? null : unpackFor(b, packed);
};

const parseMeta = (raw: string | null | undefined): BoardMeta | null => {
  const m = parseRecord(raw);
  if (!m) return null;
  return {
    name: typeof m.name === 'string' ? m.name : 'someone',
    character: isCharacterId(m.character) ? m.character : DEFAULT_CHARACTER,
    snoovatarUrl: typeof m.snoovatarUrl === 'string' ? m.snoovatarUrl : '',
    day: typeof m.day === 'number' ? m.day : 0,
  };
};

const toEntry = (b: Board, rank: number, packed: number, meta: BoardMeta | null): LeaderboardEntry => {
  const { score, timeMs, goal } = unpackFor(b, packed);
  const entry: LeaderboardEntry = {
    rank,
    username: meta?.name ?? 'someone',
    score,
    timeMs,
    character: meta?.character ?? DEFAULT_CHARACTER,
    snoovatarUrl: meta?.snoovatarUrl ?? '',
  };
  if (b.withDay && meta) entry.day = meta.day;
  if (b.packing === 'goal') entry.goal = goal ?? 0;
  return entry;
};

export const topEntries = async (store: Store, b: Board, n: number): Promise<LeaderboardEntry[]> => {
  const rows = await store.zRange(b.board, 0, n - 1, { by: 'rank', reverse: true });
  if (rows.length === 0) return [];
  const metas = (await store.hMGet(b.meta, rows.map((r) => r.member))) ?? [];
  return rows.map((r, i) => toEntry(b, i + 1, r.score, parseMeta(metas[i])));
};

export const entryFor = async (
  store: Store,
  b: Board,
  userId: string | null
): Promise<LeaderboardEntry | null> => {
  if (!userId) return null;
  const packed = await store.zScore(b.board, userId);
  const rank = await rankOf(store, b, userId);
  if (packed === undefined || rank === null) return null;
  return toEntry(b, rank, packed, parseMeta(await store.hGet(b.meta, userId)));
};

/** Ids of the top `n` users of a board, best first. */
export const topIds = async (store: Store, b: Board, start: number, stop: number): Promise<string[]> =>
  (await store.zRange(b.board, start, stop, { by: 'rank', reverse: true })).map((r) => r.member);
