import type { CharacterId } from './api';

export type CharacterInfo = {
  id: CharacterId;
  name: string;
  /** Unlock condition for the locked tag; null = open from the start. */
  unlock: string | null;
};

export const DUKE_BEST_GEMS = 25;
export const EMBER_STREAK_DAYS = 3;
/** One character is earned in each mode, by a best ranked run. */
export const KAMI_BEST_GEMS = 35;
export const TURBO_BEST_BUGS = 150;
export const INKY_BEST_STICKIES = 40;

export const DEFAULT_CHARACTER: CharacterId = 'leapkin';

export const CHARACTERS: readonly CharacterInfo[] = [
  { id: 'leapkin', name: 'Leapkin', unlock: null },
  { id: 'puff', name: 'Puff', unlock: null },
  { id: 'volt', name: 'Volt', unlock: null },
  { id: 'mochi', name: 'Mochi', unlock: null },
  { id: 'duke', name: 'Duke', unlock: `Best run of ${DUKE_BEST_GEMS} gems` },
  { id: 'ember', name: 'Ember', unlock: `${EMBER_STREAK_DAYS}-day streak` },
  { id: 'kami', name: 'Kami', unlock: `${KAMI_BEST_GEMS} gems in one hop` },
  { id: 'turbo', name: 'Turbo', unlock: `${TURBO_BEST_BUGS} bugs in one drift` },
  { id: 'inky', name: 'Inky', unlock: `${INKY_BEST_STICKIES} stickies in one brawl` },
];

export const isCharacterId = (value: unknown): value is CharacterId =>
  typeof value === 'string' && CHARACTERS.some((c) => c.id === value);

/**
 * Characters open to a player, in roster order. `bestEver` is the best ranked
 * hop run (gems); `bestDrift` and `bestBrawl` the best ranked drift (bugs) and
 * brawl (stickies) runs.
 */
export const unlockedFor = (
  bestEver: number,
  longestStreak: number,
  bestDrift = 0,
  bestBrawl = 0
): CharacterId[] =>
  CHARACTERS.filter(
    (c) =>
      c.unlock === null ||
      (c.id === 'duke' && bestEver >= DUKE_BEST_GEMS) ||
      (c.id === 'ember' && longestStreak >= EMBER_STREAK_DAYS) ||
      (c.id === 'kami' && bestEver >= KAMI_BEST_GEMS) ||
      (c.id === 'turbo' && bestDrift >= TURBO_BEST_BUGS) ||
      (c.id === 'inky' && bestBrawl >= INKY_BEST_STICKIES)
  ).map((c) => c.id);
