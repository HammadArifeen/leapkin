import type { CharacterId, Profile } from '../../shared/api.ts';
import { DEFAULT_CHARACTER, isCharacterId, unlockedFor } from '../../shared/characters.ts';
import { keys } from './keys.ts';
import { allTimeBoardFor, bestOf } from './leaderboard.ts';
import type { Store } from './store.ts';
import { EMPTY_STREAK, type StreakState } from './streak.ts';

export type StoredProfile = StreakState & {
  character: CharacterId;
  /** Best ranked hop run (gems). */
  bestEver: number;
  /**
   * Best ranked drift (bugs) and brawl (stickies) runs. Not stored on the
   * user: they are read from the modes' all-time boards.
   */
  bestDrift: number;
  bestBrawl: number;
};

export const DEFAULT_STORED_PROFILE: StoredProfile = {
  ...EMPTY_STREAK,
  character: DEFAULT_CHARACTER,
  bestEver: 0,
  bestDrift: 0,
  bestBrawl: 0,
};

/** Characters open to this profile. */
export const unlockedOf = (p: StoredProfile): CharacterId[] =>
  unlockedFor(p.bestEver, p.longestStreak, p.bestDrift, p.bestBrawl);

const int = (v: string | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.floor(n) : 0;
};

export const loadProfile = async (store: Store, userId: string | null): Promise<StoredProfile> => {
  if (!userId) return DEFAULT_STORED_PROFILE;
  const [h, drift, brawl] = await Promise.all([
    store.hGetAll(keys.user(userId)).then((r) => r ?? {}),
    bestOf(store, allTimeBoardFor('drift'), userId),
    bestOf(store, allTimeBoardFor('brawl'), userId),
  ]);
  const p: StoredProfile = {
    character: isCharacterId(h.character) ? h.character : DEFAULT_CHARACTER,
    bestEver: int(h.bestEver),
    streak: int(h.streak),
    longestStreak: int(h.longestStreak),
    lastDay: int(h.lastDay),
    bestDrift: drift?.score ?? 0,
    bestBrawl: brawl?.score ?? 0,
  };
  // Unlocks never go away, but guard against a stale pick anyway.
  if (!unlockedOf(p).includes(p.character)) p.character = DEFAULT_CHARACTER;
  return p;
};

export const saveProfile = async (store: Store, userId: string, p: StoredProfile): Promise<void> => {
  await store.hSet(keys.user(userId), {
    character: p.character,
    bestEver: String(p.bestEver),
    streak: String(p.streak),
    longestStreak: String(p.longestStreak),
    lastDay: String(p.lastDay),
  });
};

export const toProfile = (p: StoredProfile): Profile => ({
  character: p.character,
  unlocked: unlockedOf(p),
  bestEver: p.bestEver,
  longestStreak: p.longestStreak,
});

/** Picks a character. Returns null if it is locked for this user. */
export const setCharacter = async (
  store: Store,
  userId: string,
  character: CharacterId
): Promise<Profile | null> => {
  const p = await loadProfile(store, userId);
  if (!unlockedOf(p).includes(character)) return null;
  await store.hSet(keys.user(userId), { character });
  return toProfile({ ...p, character });
};
