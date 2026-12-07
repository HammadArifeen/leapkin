import type { StickerEntry } from '../../shared/api.ts';
import { keys } from './keys.ts';
import type { Store } from './store.ts';

// The sticker book: finishing any run on a day (ranked or practice, while the
// day is live) earns that day's sticker. It keeps the player's best gems and
// best stat for the day. Missed days stay empty.

const parse = (day: string, raw: string | undefined | null): StickerEntry | null => {
  const d = Number(day);
  if (!Number.isInteger(d) || d < 1 || typeof raw !== 'string') return null;
  const [gems, goal] = raw.split(',').map(Number);
  if (!Number.isFinite(gems) || !Number.isFinite(goal)) return null;
  return { day: d, gems: gems ?? 0, goal: goal ?? 0 };
};

/** Records a finished run on `day`. Returns true when this is the day's first sticker. */
export const awardSticker = async (
  store: Store,
  userId: string,
  day: number,
  gems: number,
  goal: number
): Promise<boolean> => {
  const key = keys.stickers(userId);
  const prev = parse(String(day), await store.hGet(key, String(day)));
  const best = `${Math.max(prev?.gems ?? 0, gems)},${Math.max(prev?.goal ?? 0, goal)}`;
  await store.hSet(key, { [String(day)]: best });
  return prev === null;
};

/** The user's stickers, oldest day first (empty when logged out). */
export const loadStickers = async (store: Store, userId: string | null): Promise<StickerEntry[]> => {
  if (!userId) return [];
  const all = (await store.hGetAll(keys.stickers(userId))) ?? {};
  return Object.entries(all)
    .map(([day, raw]) => parse(day, raw))
    .filter((s): s is StickerEntry => s !== null)
    .sort((a, b) => a.day - b.day);
};
