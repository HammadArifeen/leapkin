// The two games on the page: the hopping game and Leapkin Drift. Per-mode
// words for the screens, the saved choice, and the small pixel icons drift
// uses (hop's art lives in public/art; drift has none there).

import type { RunMode } from '../shared/api';
import { isRunMode } from '../shared/api';
import { INK, PALETTE, el } from './ui';

const STORAGE_KEY = 'leapkin.mode';

/** The mode picked last time on this device (hop when unknown). */
export function loadMode(): RunMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isRunMode(saved) ? saved : 'hop';
  } catch {
    return 'hop';
  }
}

export function saveMode(mode: RunMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Private mode or blocked storage: the choice just won't stick.
  }
}

export const otherMode = (mode: RunMode): RunMode => (mode === 'drift' ? 'hop' : 'drift');

/** The word sticker on the title. */
export const MODE_WORD: Readonly<Record<RunMode, string>> = { hop: 'HOP', drift: 'DRIFT' };

/** Drift's lines for the start screen. */
export const DRIFT_TEXT = {
  label: '3:00',
  name: 'BUG SQUASH',
  desc: 'SQUASH AS MANY BUGS AS YOU CAN BEFORE YOU WRECK OR THE CLOCK RUNS OUT.',
  how: 'HOLD LEFT OR RIGHT TO DRIFT. LET GO TO BOOST.',
  aside: 'YOU SHOOT BY YOURSELF. DODGE THE GOO!',
} as const;

// ------------------------------------------------------------- pixel icons

type Pixels = { rows: readonly string[]; colors: Readonly<Record<string, string>> };

const BUG: Pixels = {
  rows: [
    '...k...k...',
    '....k.k....',
    '...kkkkk...',
    '..kkwkwkk..',
    '.kkrrkrrkk.',
    'kkrRrkrrrkk',
    '.krrrkrkrk.',
    'kkrkrkrrrkk',
    '.krrrkrrrk.',
    '..kkkkkkk..',
  ],
  colors: { k: INK, r: PALETTE.red.fill, R: PALETTE.red.hi, w: '#ffffff' },
};

const CAR: Pixels = {
  rows: [
    '.....kkkkk.....',
    '....kwwkwwk....',
    '...kwwwkwwwk...',
    '.kkkkkkkkkkkkk.',
    'kmMmmmmmmmmmmyk',
    'kmmmmmmmmmmmmmk',
    'kkkkkkkkkkkkkkk',
    '..kggk...kggk..',
    '...kk.....kk...',
  ],
  colors: { k: INK, m: PALETTE.mint.fill, M: PALETTE.mint.hi, w: '#d8f4ff', y: PALETTE.yellow.fill, g: '#6b5434' },
};

const SWAP: Pixels = {
  rows: ['..k.....', '.kk.....', 'kkkkkkkk', '.kk.....', '..k..k..', '.....kk.', 'kkkkkkkk', '.....kk.', '.....k..'],
  colors: { k: INK },
};

const HOME: Pixels = {
  rows: ['...kk...', '..kkkk..', '.kkkkkk.', 'kkkkkkkk', '.k....k.', '.k.kk.k.', '.k.kk.k.', '.kkkkkk.'],
  colors: { k: INK },
};

function pixelIcon(art: Pixels, scale: number, className: string): HTMLCanvasElement {
  const w = Math.max(...art.rows.map((r) => r.length));
  const h = art.rows.length;
  const c = el('canvas', className);
  c.width = w;
  c.height = h;
  c.style.width = `${w * scale}px`;
  c.style.height = `${h * scale}px`;
  const g = c.getContext('2d');
  if (!g) return c;
  art.rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const col = art.colors[ch];
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    });
  });
  return c;
}

/** A bug (drift's score), 11x10 art pixels. */
export const bugIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(BUG, scale, className);

/** The drift car, 15x9 art pixels. */
export const carIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(CAR, scale, className);

/** A little house, for the result screen's MENU button. */
export const homeIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(HOME, scale, className);

/** Two arrows, for the switch-mode button. */
export const swapIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(SWAP, scale, className);
