// Client-side look of each character: sheet paths and the colours used for
// rays, confetti and the pedestal band. Names and unlock rules come from
// src/shared/characters.ts.

import type { CharacterId } from '../shared/api';
import { CHARACTERS, type CharacterInfo } from '../shared/characters';

export type CharStyle = { base: string; hi: string; sh: string; dk: string };

export const CHAR_STYLE: Record<CharacterId, CharStyle> = {
  leapkin: { base: '#ffc93c', hi: '#fff09a', sh: '#f2961f', dk: '#c9650f' },
  puff: { base: '#ff8fc0', hi: '#ffd6ea', sh: '#e0569a', dk: '#b03a78' },
  volt: { base: '#7ef0b0', hi: '#d8ffe9', sh: '#3fbf86', dk: '#23865c' },
  mochi: { base: '#fff3e6', hi: '#ffffff', sh: '#ead2bd', dk: '#b59276' },
  duke: { base: '#6d6fe0', hi: '#a9abff', sh: '#4a4cb8', dk: '#2e3080' },
  ember: { base: '#ff8a3d', hi: '#ffd08a', sh: '#e0561f', dk: '#a83a12' },
  kami: { base: '#6fd0ff', hi: '#d4f3ff', sh: '#2f9fe0', dk: '#1b6aa8' },
  turbo: { base: '#f2473f', hi: '#ff9a8a', sh: '#c22a30', dk: '#8a1a24' },
  inky: { base: '#4a4560', hi: '#8d86a8', sh: '#2f2b42', dk: '#1b1828' },
};

/** Ray colours per character (Mochi is white, so its rays borrow a warm cream). */
export const RAY_COLORS: Record<CharacterId, [string, string]> = {
  leapkin: ['#ffd96b', '#ffe9a3'],
  puff: ['#ffb3d4', '#ffd6ea'],
  volt: ['#a8f5c9', '#d8ffe9'],
  mochi: ['#f5dcc4', '#fff3e6'],
  duke: ['#a9abff', '#cfd0ff'],
  ember: ['#ffb27a', '#ffd08a'],
  kami: ['#a6e2ff', '#d4f3ff'],
  turbo: ['#ff9a8a', '#ffc4ba'],
  inky: ['#b3adc9', '#d3cfe3'],
};

export const ROSTER: readonly CharacterInfo[] = CHARACTERS;

export function charInfo(id: CharacterId): CharacterInfo {
  return CHARACTERS.find((c) => c.id === id) ?? { id, name: id, unlock: null };
}

export function confettiColors(id: CharacterId): string[] {
  const s = CHAR_STYLE[id];
  return [s.base, s.hi, s.sh, '#ffffff', '#ff5fa2', '#ffc93c'];
}

export function sheetUrl(id: CharacterId, locked = false): string {
  return `/art/chars/${id}${locked ? '_locked' : ''}.png`;
}
