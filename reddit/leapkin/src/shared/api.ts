/**
 * Leapkin shared contract: Contract A (page <-> Godot bridge) and Contract B
 * (HTTP API under `/api`). Types and constants only; no Devvit imports, so the
 * client, the server and tests can all use it.
 *
 * Day-specific helpers live in `./days` (`dayInfo`, `twistForDay`, ...),
 * characters in `./characters`, the ghost track codec in `./track`.
 */

// ---------------------------------------------------------------------------
// Contract A: page <-> Godot
// ---------------------------------------------------------------------------

export type CharacterId =
  | 'leapkin'
  | 'puff'
  | 'volt'
  | 'mochi'
  | 'duke'
  | 'ember'
  | 'kami'
  | 'turbo'
  | 'inky';

/**
 * Which game a run plays: the hopping game, Leapkin Drift (a car that drifts
 * round the desk squashing bugs for up to 3:00) or Leapkin Brawl (a critter
 * that walks the desk peeling rogue stickies for up to 3:00). Godot picks the
 * scene from `RunConfig.mode`. Drift and brawl runs have no ghosts, live
 * players, quests or stickers; their `score` is bugs squashed / stickies peeled.
 */
export type RunMode = 'hop' | 'drift' | 'brawl';

/** The score-and-time modes: everything but hop. */
export type TimedMode = Exclude<RunMode, 'hop'>;

export const isRunMode = (v: unknown): v is RunMode => v === 'hop' || v === 'drift' || v === 'brawl';

/** True for the modes that rank their score, then the longer run (drift and brawl). */
export const isTimed = (m: RunMode): m is TimedMode => m !== 'hop';

export type MapId =
  | 'mat'
  | 'notebook'
  | 'cork'
  | 'graph'
  | 'kraft'
  | 'desk'
  | 'chalk'
  | 'blueprint'
  | 'sketch';

export type TwistParams = {
  gravityMul: number;
  jumpMul: number;
  speedMul: number;
  gemCount: 1 | 2;
  /** Extra seconds before the first hazards appear. */
  startDelay: number;
  /** Speed (px/s) at which gems drift toward the player; 0 = no drift. */
  gemDrift: number;
  /** Gems closer than this (px) get pulled in; 0 = off. */
  magnet: number;
  /** Multiplies acceleration and friction; below 1 the floor is slippery. */
  grip: number;
  /** Speed (px/s) of a breeze that pushes the player; 0 = calm. */
  wind: number;
  /** Player size (and hitbox) multiplier. */
  size: number;
  /** 1 = the player leaves a paint trail (cosmetic). */
  paint: 0 | 1;
  /** 1 = the floor edges bounce the player back. */
  bounce: 0 | 1;
};

export type RunConfig = {
  /** Always set by the server; Godot picks the scene from it. */
  mode: RunMode;
  seed: number;
  day: number;
  ranked: boolean;
  character: CharacterId;
  twist: TwistParams;
  /** The day's twist id, so the game can draw its effects and badge. */
  twistId: string;
  twistName: string;
  /** The day's desk; everyone plays the same one. */
  map: MapId;
  /** The day's stat, ranked on today's board (see `Goal`). */
  goalName: string;
  /** Popped in the game each time the stat goes up. */
  goalWord: string;
  /** How far the quest can go for the run's gems; the game stops counting there. */
  goalCap: Goal['cap'];
};

export type GhostTrack = {
  name: string;
  character: CharacterId;
  /** `encodeTrack()` output (see `./track`). */
  track: string;
  score: number;
  /**
   * Display tag. Runs from the ghost's own day: `'TOP'`, `'RIVAL'` or
   * `'RECENT'`. Fill-ins from an earlier day: `'#<day>'`, e.g. `'#12'`.
   */
  tag: string;
};

export type LivePlayer = {
  /** Reddit user id (t2_...). Clients drop messages whose id is their own. */
  id: string;
  name: string;
  character: CharacterId;
  x: number;
  y: number;
  h: number;
  s: number;
};

// ---------------------------------------------------------------------------
// Contract B: shared shapes
// ---------------------------------------------------------------------------

/**
 * How a day's stat is stored and read: a whole count, tenths of a percent
 * (`'pct10'`, 234 = 23.4%) or tenths (`'tenths'`, 123 = 12.3).
 */
export type GoalUnit = 'count' | 'pct10' | 'tenths';

/**
 * The day's side quest. Today's board ranks by it (then gems, then time);
 * the all-time board ranks by gems. Quests only count once the first gem is
 * grabbed (nothing can hurt you before that), and the most a run can score
 * grows with its gems (`cap`), so nobody can farm one on a single gem.
 */
export type Goal = {
  /** Board label, plural, e.g. `'Stars Caught'`. */
  name: string;
  /** The label for exactly 1, when dropping a final S won't do, e.g. `'Star Caught'`. */
  one?: string;
  /** Popped in the game when the stat goes up, e.g. `'STAR!'`. */
  word: string;
  /** One plain line on how to score it. */
  how: string;
  unit: GoalUnit;
  /** Most a run with `g` gems can score: `min(max, base + perGem * g)`. */
  cap: { base: number; perGem: number; max?: number };
};

export type Twist = {
  /** Short stable id, e.g. `'moon'`. */
  id: string;
  name: string;
  /** One plain line for the start screen. */
  desc: string;
  params: TwistParams;
  goal: Goal;
};

export type DayInfo = {
  day: number;
  /** `'YYYY-MM-DD'` (UTC). */
  dateUtc: string;
  seed: number;
  twist: Twist;
  map: MapId;
};

export type Profile = {
  character: CharacterId;
  unlocked: CharacterId[];
  bestEver: number;
  longestStreak: number;
};

export type LeaderboardEntry = {
  /** 1-based. */
  rank: number;
  username: string;
  /** Gems. */
  score: number;
  timeMs: number;
  character: CharacterId;
  /** Empty string when the player has no Snoovatar. */
  snoovatarUrl: string;
  /** Set on all-time entries: the day the run was made. */
  day?: number;
  /** Set on today's entries: the day's stat for this run (see `Goal`). */
  goal?: number;
};

/**
 * `goal` is the day's stat; set for runs on a hop day board. For drift,
 * `score` is bugs squashed and `timeMs` how long the car lasted; for brawl,
 * stickies peeled and how long the critter lasted.
 */
export type RunResult = { score: number; timeMs: number; goal?: number };

/** One mode's numbers for the post's day, as `InitResponse` carries them. */
export type ModeInit = {
  triesLeft: number;
  bestToday: RunResult | null;
  top3: LeaderboardEntry[];
};

/** One sticker in a player's book: a day they finished a run, with their bests. */
export type StickerEntry = { day: number; gems: number; goal: number };

/** Every error response body. */
export type ApiError = { error: string };

// ---------------------------------------------------------------------------
// Contract B: routes
// ---------------------------------------------------------------------------

/**
 * `GET /api/init`
 *
 * - `today` is the current UTC day. The post's own day is `postDay`; use
 *   `dayInfo(postDay)` from `./days` to show it (hub posts: same as today).
 * - `isCurrentDay` is true for the hub post, or a daily post whose day is today.
 *   Ranked play needs `isCurrentDay` and a logged-in user.
 * - `triesLeft`, `bestToday`, `top3`, `playedToday` and `liveCount` are for
 *   `postDay`. `triesLeft` is 0 when logged out or on a past day.
 * - `streak` is the current streak (0 once a day has been missed).
 * - Logged out: `username` is null, `snoovatarUrl` is '' and `profile` is the
 *   default profile.
 * - `todayPostUrl` is the full URL of the post where ranked play happens today
 *   (today's daily post if it exists, else the hub), for `navigateTo`; null if
 *   neither is known.
 * - The top-level `triesLeft`, `bestToday` and `top3` are hop's; `drift` and
 *   `brawl` have the same three for Leapkin Drift and Leapkin Brawl (each
 *   with its own tries and boards).
 */
export type InitResponse = {
  username: string | null;
  snoovatarUrl: string;
  today: DayInfo;
  postDay: number;
  isCurrentDay: boolean;
  todayPostUrl: string | null;
  triesLeft: number;
  streak: number;
  bestToday: RunResult | null;
  profile: Profile;
  top3: LeaderboardEntry[];
  liveCount: number;
  playedToday: number;
  /** The viewer's sticker book, oldest first (empty when logged out). */
  stickers: StickerEntry[];
  drift: ModeInit;
  brawl: ModeInit;
};

/** `POST /api/run/start`. A missing `mode` means `'hop'`. */
export type RunStartRequest = { practice: boolean; mode?: RunMode };

/** Why a run that was asked to be ranked came back unranked. */
export type RunStartReason = 'login' | 'no_tries' | 'past_day';

/**
 * Always returns a token and a config, so a run can always start.
 * `reason` is set when `practice: false` was asked for but `ranked` is false.
 * A ranked start uses up one of the day's tries for that mode immediately
 * (`triesLeft` is that mode's). The token carries the mode to the finish.
 */
export type RunStartResponse = {
  runToken: string;
  ranked: boolean;
  triesLeft: number;
  config: RunConfig;
  reason?: RunStartReason;
};

/**
 * `POST /api/run/finish`
 *
 * Errors: 400 bad body, 401 logged out (ranked token), 403 token belongs to
 * someone else, 409 token unknown/expired/already used, 422 run failed the
 * sanity checks. On any error, show the score without a rank.
 *
 * The run's mode comes from its token. For drift, `score` is bugs squashed,
 * `timeMs` how long the car lasted (at most `DRIFT_RUN_MS`) and `goal` is 0;
 * brawl is the same with stickies peeled.
 */
export type RunFinishRequest = {
  runToken: string;
  score: number;
  timeMs: number;
  track: string;
  death: [number, number];
  character: CharacterId;
  /** The day's stat for this run (see `Goal`). */
  goal: number;
};

/**
 * `rank`/`prevRank` are the player's place on the run's day board after and
 * before this run (1-based, null when not on the board). `percentile` is the
 * share (0..100) of the day's other players this player is ahead of; 100 when
 * alone. `bestToday`, `streak` and `triesLeft` refer to the run's day.
 * All of them are on the run's mode's board and tries; drift and brawl runs
 * always come back with `goal` 0 and `newSticker` false.
 */
export type FinishResponse = {
  mode: RunMode;
  ranked: boolean;
  score: number;
  rank: number | null;
  prevRank: number | null;
  percentile: number | null;
  bestToday: RunResult | null;
  streak: number;
  triesLeft: number;
  newUnlocks: CharacterId[];
  /** The day's stat as the server counted it. */
  goal: number;
  /** True when this run earned the viewer the day's sticker for the first time. */
  newSticker: boolean;
};
export type RunFinishResponse = FinishResponse;

/**
 * `GET /api/leaderboard?scope=today|all&mode=hop|drift|brawl` (top 10).
 * `today` = the post's day; a missing `mode` means hop. Drift boards rank bugs
 * squashed, then the longer run; brawl boards the same with stickies peeled.
 */
export type LeaderboardScope = 'today' | 'all';
export type LeaderboardResponse = {
  top: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  total: number;
};

/** `GET /api/ghosts` (for the post's day; up to 4 ghosts, up to 200 stamps). */
export type GhostsResponse = {
  ghosts: GhostTrack[];
  stamps: [number, number][];
};

/** `POST /api/profile` -> `Profile`. 403 if the character is locked, 401 logged out. */
export type ProfileRequest = { character: CharacterId };
export type ProfileResponse = Profile;

/**
 * `POST /api/live`: relayed to realtime channel `liveChannel(postDay)` as a
 * `LivePlayer`. Logged-out callers are not relayed but still get the count.
 */
export type LiveRequest = {
  x: number;
  y: number;
  h: number;
  s: number;
  character: CharacterId;
};
export type LiveResponse = { liveCount: number };

/**
 * `POST /api/share`: posts a short, spoiler-free comment on the current post.
 * Drift and brawl shares send their `mode` and the run's `timeMs`.
 */
export type ShareRequest = { score: number; goal?: number; mode?: RunMode; timeMs?: number };
export type ShareResponse = { ok: boolean };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Ranked tries per day, counted separately for each mode. */
export const MAX_RANKED_TRIES = 3;

/**
 * A drift run ends when the car is wrecked or after this long (3:00); a brawl
 * run when the critter is knocked out or after the same 3:00.
 */
export const DRIFT_RUN_MS = 180_000;

/** `triesLeft` for an account with unlimited ranked tries (the developer's). */
export const UNLIMITED_TRIES = 999;

/** Realtime channel for live players on a given day (letters, digits, `_`). */
export const liveChannel = (day: number): string => `live_${day}`;

export type HazardUnlock = { name: string; gems: number };

/** Gem count at which each hazard first appears, in order. */
export const HAZARD_UNLOCKS: readonly HazardUnlock[] = [
  { name: 'Logs', gems: 1 },
  { name: 'Bombs', gems: 5 },
  { name: 'Grenades', gems: 10 },
  { name: 'Lasers', gems: 15 },
  { name: 'Shooters', gems: 20 },
  { name: 'Splitters', gems: 35 },
  { name: 'Triple lasers', gems: 45 },
  { name: 'Smash balls', gems: 55 },
  { name: 'Snipper', gems: 65 },
  { name: 'Pushpin', gems: 75 },
  { name: 'Gloop', gems: 85 },
];

/** The first hazard not yet reached with `score` gems, or null past the last. */
export const nextHazard = (score: number): HazardUnlock | null =>
  HAZARD_UNLOCKS.find((h) => h.gems > score) ?? null;

/**
 * `GET /api/player?name=<board name>&mode=<mode>`: the public card behind a
 * leaderboard row. `mode` is the board the row was on (a hint for the lookup;
 * the card is the same). 404 when nobody by that name has a ranked run.
 */
export type PlayerStats = {
  username: string;
  /** The character they have picked now. */
  character: CharacterId;
  /** Day streak as of today, and the longest ever. */
  streak: number;
  longestStreak: number;
  /** Stickers in their book. */
  stickers: number;
  /** Best ranked runs: hop gems, drift bugs, brawl stickies (0 = none yet). */
  bestHop: number;
  bestDrift: number;
  bestBrawl: number;
  /** Characters open to them, out of `characters`. */
  unlocked: number;
  characters: number;
};
