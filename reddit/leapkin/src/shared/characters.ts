import type { CharacterId } from './api';

export type CharacterInfo = {
  id: CharacterId;
  name: string;
  /** Unlock condition for the locked tag; null = open from the start. */
  unlock: string | null;
};

export const DUKE_BEST_GEMS = 25;
export const EMBER_STREAK_DAYS = 3;

export const DEFAULT_CHARACTER: CharacterId = 'leapkin';

export const CHARACTERS: readonly CharacterInfo[] = [
  { id: 'leapkin', name: 'Leapkin', unlock: null },
  { id: 'puff', name: 'Puff', unlock: null },
  { id: 'volt', name: 'Volt', unlock: null },
  { id: 'mochi', name: 'Mochi', unlock: null },
  { id: 'duke', name: 'Duke', unlock: `Best run of ${DUKE_BEST_GEMS} gems` },
  { id: 'ember', name: 'Ember', unlock: `${EMBER_STREAK_DAYS}-day streak` },
];

export const isCharacterId = (value: unknown): value is CharacterId =>
  typeof value === 'string' && CHARACTERS.some((c) => c.id === value);

/** Characters open to a player, in roster order. */
export const unlockedFor = (bestEver: number, longestStreak: number): CharacterId[] =>
  CHARACTERS.filter(
    (c) =>
      c.unlock === null ||
      (c.id === 'duke' && bestEver >= DUKE_BEST_GEMS) ||
      (c.id === 'ember' && longestStreak >= EMBER_STREAK_DAYS)
  ).map((c) => c.id);
