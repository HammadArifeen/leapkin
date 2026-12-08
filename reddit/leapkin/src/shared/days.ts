import type { DayInfo, Goal, MapId, Twist, TwistParams } from './api';

/** Day #1 starts at 2026-12-06 00:00 UTC. */
const DAY1_MS = Date.UTC(2026, 11, 6);
const DAY_MS = 86_400_000;

/** UTC day number of `date`; 2026-12-06 is day 1. */
export const dayNumberFor = (date: Date): number =>
  Math.floor((date.getTime() - DAY1_MS) / DAY_MS) + 1;

/** `'YYYY-MM-DD'` (UTC) of a day number. */
export const dateForDay = (day: number): string =>
  new Date(DAY1_MS + (day - 1) * DAY_MS).toISOString().slice(0, 10);

/** murmur3 finalizer: a bijection on uint32, so distinct inputs never collide. */
const mix32 = (n: number): number => {
  let h = n >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
};

/** Deterministic uint32 seed for a day. Consecutive days always differ. */
export const seedForDay = (day: number): number =>
  mix32(Math.imul(day | 0, 0x9e3779b1) ^ 0x1ea9c1d5);

export const DEFAULT_TWIST_PARAMS: TwistParams = {
  gravityMul: 1,
  jumpMul: 1,
  speedMul: 1,
  gemCount: 1,
  startDelay: 0,
  gemDrift: 0,
  magnet: 0,
  grip: 1,
  wind: 0,
  size: 1,
  paint: 0,
  bounce: 0,
};

const twist = (
  id: string,
  name: string,
  desc: string,
  params: Partial<TwistParams>,
  goal: Goal
): Twist => ({ id, name, desc, params: { ...DEFAULT_TWIST_PARAMS, ...params }, goal });

const quest = (
  name: string,
  word: string,
  how: string,
  cap: Goal['cap'],
  extra: Partial<Pick<Goal, 'one' | 'unit'>> = {}
): Goal => ({ name, word, how, unit: 'count', cap, ...extra });

// Each twist changes how the day plays and has its own look in the game
// (drawn by leapkin/twist_fx.gd, keyed by id), plus its own side quest for
// today's board (counted by leapkin/goal.gd, keyed by id). Hazard timing
// never changes. Quest caps sit well above what a good run scores, so they
// only stop farming: a few seconds' worth per gem.
export const TWISTS: readonly Twist[] = [
  twist(
    'moon',
    'Moon Hop',
    'Floaty moon hops. You hang in the air much longer.',
    { gravityMul: 0.55, jumpMul: 0.8 },
    quest('Stars Caught', 'STAR!', 'Hop through the stars floating over the desk.', { base: 2, perGem: 2 }, {
      one: 'Star Caught',
    })
  ),
  twist(
    'bighops',
    'Big Hops',
    'Huge hops that land with a THUMP.',
    { jumpMul: 1.2 },
    quest('Hop-overs', 'HOP-OVER!', 'Hop clean over danger. Each one counts once.', { base: 2, perGem: 2 })
  ),
  twist(
    'gemrain',
    'Gem Rain',
    'Gems fall from the sky, two at a time.',
    { gemCount: 2 },
    quest('Sky Catches', 'SKY CATCH!', "Be under a gem when it lands. Watch its shadow.", { base: 0, perGem: 1 }, {
      one: 'Sky Catch',
    })
  ),
  twist(
    'magnet',
    'Gem Magnet',
    'Get close and gems zip right to you.',
    { magnet: 56 },
    quest('Seconds Still', 'STILL!', 'Stand still while danger is out. Gems come.', { base: 30, perGem: 30 }, {
      unit: 'tenths',
    })
  ),
  twist(
    'zippy',
    'Zippy',
    'You run way faster. Try not to zoom into things.',
    { speedMul: 1.25 },
    quest('Meters Zipped', 'ZOOM!', 'Keep zipping. Every meter you run counts.', { base: 60, perGem: 25 }, {
      one: 'Meter Zipped',
    })
  ),
  twist(
    'ice',
    'Ice Desk',
    'Slippery floor! You slide and skate around.',
    { grip: 0.25 },
    quest('Meters Glided', 'GLIDE!', 'Let go of the stick and glide. Meters count.', { base: 20, perGem: 15 }, {
      one: 'Meter Glided',
    })
  ),
  twist(
    'windy',
    'Windy Day',
    'A breeze keeps pushing you. It turns now and then.',
    { wind: 24 },
    quest('Leaves Caught', 'LEAF!', 'Catch the leaves the wind blows across.', { base: 3, perGem: 2 }, {
      one: 'Leaf Caught',
    })
  ),
  twist(
    'tiny',
    'Tiny Day',
    'You are tiny today. Squeeze between hazards.',
    { size: 0.7 },
    quest('Near Misses', 'CLOSE ONE!', 'Let danger brush right past you, no hit.', { base: 3, perGem: 3 }, {
      one: 'Near Miss',
    })
  ),
  twist(
    'paint',
    'Paint Day',
    'You leave a trail of paint. Gems refill your brush.',
    { paint: 1 },
    quest('Floor Painted', 'REFILL!', 'Paint as much of the floor as you can.', { base: 60, perGem: 60, max: 1000 }, {
      unit: 'pct10',
    })
  ),
  twist(
    'boing',
    'Boing Walls',
    'The floor edges are bouncy. Bump them to ricochet.',
    { bounce: 1 },
    quest('Ricochets', 'RICOCHET!', 'Bounce off one wall, then a different one.', { base: 3, perGem: 2 })
  ),
];

/** The stat's number as shown: `'4'`, `'12.3'` or `'23.4%'`. */
export const goalValue = (goal: Goal, value: number): string =>
  goal.unit === 'pct10'
    ? `${(value / 10).toFixed(1)}%`
    : goal.unit === 'tenths'
      ? (value / 10).toFixed(1)
      : String(value);

/** The stat with its label, upper case: `'4 STARS CAUGHT'`, `'1 NEAR MISS'`, `'23.4% FLOOR PAINTED'`. */
export const goalText = (goal: Goal, value: number): string => {
  const plural = goal.name.toUpperCase();
  const single = goal.one ? goal.one.toUpperCase() : plural.endsWith('S') ? plural.slice(0, -1) : plural;
  const label = goal.unit === 'count' && value === 1 ? single : plural;
  return `${goalValue(goal, value)} ${label}`;
};

/** Most a run with `gems` gems can score (see `Goal.cap`). */
export const goalCap = (goal: Goal, gems: number): number =>
  Math.min(goal.cap.max ?? Number.MAX_SAFE_INTEGER, goal.cap.base + goal.cap.perGem * Math.max(0, gems));

/** Every desk, in the order the art tools draw them. */
export const MAPS: readonly MapId[] = [
  'mat',
  'notebook',
  'cork',
  'graph',
  'kraft',
  'desk',
  'chalk',
  'blueprint',
  'sketch',
];

/** Desk names as the game shows them. */
export const MAP_NAMES: Readonly<Record<MapId, string>> = {
  mat: 'Cutting Mat',
  notebook: 'Notebook',
  cork: 'Cork Board',
  graph: 'Graph Paper',
  kraft: 'Kraft Box',
  desk: 'Wood Desk',
  chalk: 'Chalkboard',
  blueprint: 'Blueprint',
  sketch: 'Sketchbook',
};

/** Seeded shuffle of `0..n-1` for one cycle of n days. */
const cycleOrder = (n: number, salt: number, cycle: number): number[] => {
  const order = Array.from({ length: n }, (_, i) => i);
  let h = mix32(Math.imul(cycle | 0, 0x2545f491) ^ salt);
  for (let i = order.length - 1; i > 0; i--) {
    h = mix32(h + i);
    const j = h % (i + 1);
    const a = order[i]!;
    order[i] = order[j]!;
    order[j] = a;
  }
  return order;
};

/**
 * Index into a list of n for a day: each cycle of n days uses every entry
 * once, and the same entry never comes up two days running.
 */
const cycleIndexForDay = (day: number, n: number, salt: number): number => {
  const k = day - 1;
  const cycle = Math.floor(k / n);
  const pos = k - cycle * n;
  const order = cycleOrder(n, salt, cycle);
  // At a cycle boundary, avoid repeating the previous cycle's last entry
  // (swapping slots 0 and 1 leaves the last slot alone).
  const prevLast = cycleOrder(n, salt, cycle - 1)[n - 1];
  if (order[0] === prevLast) {
    const a = order[0]!;
    order[0] = order[1]!;
    order[1] = a;
  }
  return order[pos]!;
};

/** The day's twist; never the same twist two days running. */
export const twistForDay = (day: number): Twist => TWISTS[cycleIndexForDay(day, TWISTS.length, 0x7a15c0de)]!;

/** The day's desk; never the same desk two days running. */
export const mapForDay = (day: number): MapId => MAPS[cycleIndexForDay(day, MAPS.length, 0x3d0c5a1e)]!;

export const dayInfo = (day: number): DayInfo => ({
  day,
  dateUtc: dateForDay(day),
  seed: seedForDay(day),
  twist: twistForDay(day),
  map: mapForDay(day),
});

/** What the game needs to know about the day, for a run on it. */
export const dayConfigParts = (
  info: DayInfo
): {
  twist: TwistParams;
  twistId: string;
  twistName: string;
  map: MapId;
  goalName: string;
  goalWord: string;
  goalCap: Goal['cap'];
} => ({
  twist: info.twist.params,
  twistId: info.twist.id,
  twistName: info.twist.name,
  map: info.map,
  goalName: info.twist.goal.name,
  goalWord: info.twist.goal.word,
  goalCap: info.twist.goal.cap,
});

/**
 * The first day on or after `from` with the twist `id` (every twist comes up
 * within two cycles). `from` itself if the id is unknown.
 */
export const dayForTwist = (id: string, from: number): number => {
  for (let d = from; d < from + TWISTS.length * 2; d++) if (twistForDay(d).id === id) return d;
  return from;
};
