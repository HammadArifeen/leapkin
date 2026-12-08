import type { PlayerStats, RunMode } from '../../shared/api.ts';
import { CHARACTERS } from '../../shared/characters.ts';
import { parseRecord } from './json.ts';
import { allTimeBoardFor } from './leaderboard.ts';
import { loadProfile, unlockedOf } from './profile.ts';
import { loadStickers } from './stickers.ts';
import type { Store } from './store.ts';
import { currentStreak } from './streak.ts';

// A player's public card, opened from a leaderboard row. Everything on it is
// read from what the game already keeps (boards, streak, sticker book);
// nothing is written.

const MODES: readonly RunMode[] = ['hop', 'drift', 'brawl'];

/** A board name as a row shows it: Reddit's letters, digits, `_` and `-`. */
export const parsePlayerName = (v: unknown): string | null =>
  typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : null;

/**
 * The user id behind a board name. Every ranked run lands on its mode's
 * all-time board, so anyone a row can show is on one of the three; `first`
 * is the mode the row came from, looked at before the others.
 */
export const findPlayerId = async (store: Store, name: string, first: RunMode = 'hop'): Promise<string | null> => {
  for (const mode of [first, ...MODES.filter((m) => m !== first)]) {
    const metas = (await store.hGetAll(allTimeBoardFor(mode).meta)) ?? {};
    for (const [userId, raw] of Object.entries(metas)) {
      if (parseRecord(raw)?.name === name) return userId;
    }
  }
  return null;
};

/** The card for `name` as of `today`, or null when nobody by that name has ranked. */
export const playerStats = async (
  store: Store,
  name: string,
  today: number,
  first: RunMode = 'hop'
): Promise<PlayerStats | null> => {
  const userId = await findPlayerId(store, name, first);
  if (!userId) return null;
  const [p, stickers] = await Promise.all([loadProfile(store, userId), loadStickers(store, userId)]);
  return {
    username: name,
    character: p.character,
    streak: currentStreak(p, today),
    longestStreak: p.longestStreak,
    stickers: stickers.length,
    bestHop: p.bestEver,
    bestDrift: p.bestDrift,
    bestBrawl: p.bestBrawl,
    unlocked: unlockedOf(p).length,
    characters: CHARACTERS.length,
  };
};
