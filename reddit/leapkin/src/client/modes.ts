// The three games on the page: the hopping game, Leapkin Drift and Leapkin
// Brawl. Per-mode words for the screens, the saved choice, and the small pixel
// icons drift and brawl use (hop's art lives in public/art; they have none there).

import type { RunMode, TimedMode } from '../shared/api';
import { isRunMode, isTimed } from '../shared/api';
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

/** SWITCH MODE goes round: hop, drift, brawl, hop. */
export const nextMode = (mode: RunMode): RunMode => (mode === 'hop' ? 'drift' : mode === 'drift' ? 'brawl' : 'hop');

/** Marks `node` with its mode's class (`drift` or `brawl`, never both); hop wears neither. */
export function setModeClass(node: Element, mode: RunMode): void {
  node.classList.toggle('drift', mode === 'drift');
  node.classList.toggle('brawl', mode === 'brawl');
}

/** The word sticker on the title. */
export const MODE_WORD: Readonly<Record<RunMode, string>> = { hop: 'HOP', drift: 'DRIFT', brawl: 'BRAWL' };

type CardText = { label: string; name: string; desc: string; how: string; aside: string };

/** Drift's lines for the start screen. */
export const DRIFT_TEXT: Readonly<CardText> = {
  label: '3:00',
  name: 'BUG SQUASH',
  desc: 'SQUASH AS MANY BUGS AS YOU CAN BEFORE YOU WRECK OR THE CLOCK RUNS OUT.',
  how: 'HOLD LEFT OR RIGHT TO DRIFT. LET GO TO BOOST.',
  aside: 'YOU SHOOT BY YOURSELF. DODGE THE GOO!',
};

/** Brawl's lines for the start screen. */
export const BRAWL_TEXT: Readonly<CardText> = {
  label: '3:00',
  name: 'STICKY BRAWL',
  desc: 'PEEL AS MANY ROGUE STICKIES AS YOU CAN BEFORE YOU ARE KNOCKED OUT OR THE CLOCK RUNS OUT.',
  how: 'DRAG TO MOVE, YOUR BLASTER AIMS ITSELF. TAP HOP TO DODGE!',
  aside: 'PICK A POWER-UP AND THE STICKIES GET ONE TOO!',
};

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

const STICKY: Pixels = {
  rows: [
    'kkkkkkkkkkk',
    'kPPPPPPPPPk',
    'kpkpppppkpk',
    'kppkpppkppk',
    'kppwkpkwppk',
    'kpppppppppk',
    'kpppkkkpppk',
    'kpppppppkkk',
    'kppppppkdk.',
    'kkkkkkkkk..',
  ],
  colors: { k: INK, p: PALETTE.pink.fill, P: PALETTE.pink.hi, d: PALETTE.pink.lo, w: '#ffffff' },
};

const FIST: Pixels = {
  rows: [
    '.kkkkkkkkkk',
    '.kYykYykYyk',
    '.kyykyykyyk',
    '.kyykyykyyk',
    'kkkkkkkkyyk',
    'kyyyyyykyyk',
    'kkkkkkkkyyk',
    '.kyyyyyyyyk',
    '.kyyyyyyyk.',
    '..kkkkkkk..',
  ],
  colors: { k: INK, y: PALETTE.yellow.fill, Y: PALETTE.yellow.hi },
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

/** An angry sticky note (brawl's score), 11x10 art pixels. */
export const stickyIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(STICKY, scale, className);

/** The brawler's fist, 11x10 art pixels. */
export const fistIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(FIST, scale, className);

/** A little house, for the result screen's MENU button. */
export const homeIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(HOME, scale, className);

/** Two arrows, for the switch-mode button. */
export const swapIcon = (scale = 2, className = 'px-ico'): HTMLCanvasElement => pixelIcon(SWAP, scale, className);

// ------------------------------------------------- drift's and brawl's looks

/** What a score-and-time mode calls its things on the screens, and what it draws. */
export type TimedLook = {
  text: Readonly<CardText>;
  /** e.g. DRIFTERS, and their runs, DRIFTS. */
  players: string;
  runs: string;
  /** What the score counts (one, many) and what was done to them, e.g. BUG, BUGS, SQUASHED. */
  thing: string;
  things: string;
  did: string;
  scoreIcon: typeof bugIcon;
  cardIcon: typeof bugIcon;
  /** Puff colours for the title word, confetti for lasting the whole 3:00. */
  puff: string[];
  confetti: string[];
};

export const TIMED: Readonly<Record<TimedMode, TimedLook>> = {
  drift: {
    text: DRIFT_TEXT,
    players: 'DRIFTERS',
    runs: 'DRIFTS',
    thing: 'BUG',
    things: 'BUGS',
    did: 'SQUASHED',
    scoreIcon: bugIcon,
    cardIcon: carIcon,
    puff: ['#ffffff', '#7ef0b0', '#d8ffe9'],
    confetti: ['#7ef0b0', '#ffffff', '#ffc93c', '#1f6f66'],
  },
  brawl: {
    text: BRAWL_TEXT,
    players: 'BRAWLERS',
    runs: 'BRAWLS',
    thing: 'STICKY',
    things: 'STICKIES',
    did: 'PEELED',
    scoreIcon: stickyIcon,
    cardIcon: fistIcon,
    puff: ['#ffffff', '#ff7a9a', '#ffb3c4'],
    confetti: ['#ff7a9a', '#ffffff', '#ffc93c', '#d9486c'],
  },
};

/** The mode's look, or null for hop. */
export const timedLook = (mode: RunMode): TimedLook | null => (isTimed(mode) ? TIMED[mode] : null);
