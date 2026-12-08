// In-memory stand-in for the server, used with `?mock=1` for local testing.
// Every mode works end to end: hop, drift and brawl each have their own tries,
// boards and best, and tokens carry their mode like the server's.
//
// Extra URL switches: `anon=1` (logged out), `past=1` (an old daily post),
// `tries=N` (or `tries=inf` for the developer's unlimited tries; applies to
// every mode), `empty=1` (nobody has played yet), `offline=1` (init fails, so
// the page falls back to offline mode), `slow=1` (responses take 1.5 s).

import type {
  CharacterId,
  FinishResponse,
  GhostTrack,
  InitResponse,
  LeaderboardEntry,
  ModeInit,
  PlayerStats,
  Profile,
  RunConfig,
  RunMode,
  RunResult,
  StickerEntry,
  TimedMode,
} from '../shared/api';
import { MAX_RANKED_TRIES, UNLIMITED_TRIES, isTimed } from '../shared/api';
import { CHARACTERS, unlockedFor } from '../shared/characters';
import { dayConfigParts, dayInfo, dayNumberFor, goalCap } from '../shared/days';
import { encodeTrack, type TrackSample } from '../shared/track';
import type { Api } from './api';
import { ApiFailure } from './errors';

const q = new URLSearchParams(window.location.search);
const anon = q.get('anon') === '1';
const past = q.get('past') === '1';
const empty = q.get('empty') === '1';
const offline = q.get('offline') === '1';
const slow = q.get('slow') === '1';
const unlimited = q.get('tries') === 'inf';
const startTries = unlimited
  ? UNLIMITED_TRIES
  : q.has('tries') ? Math.max(0, Math.min(3, Number(q.get('tries')) || 0)) : MAX_RANKED_TRIES;

// On launch day there is no older post, so a past-day mock pretends it is day 3.
const today = past ? Math.max(3, dayNumberFor(new Date())) : dayNumberFor(new Date());
const postDay = past ? today - 2 : today;
const ME = 'you_hopper';

type BoardRow = { username: string; score: number; timeMs: number; character: CharacterId; day: number; goal: number };

const dayGoal = dayInfo(postDay).twist.goal;
// Some hoppers chase the day's stat, some just chase gems, so the two boards differ.
const KNACK = [0.3, 0.55, 0.8, 0.25, 0.9, 0.5, 0.4, 0.7, 0.2, 0.6, 0.35, 0.5];
const mockGoal = (score: number, i: number): number =>
  Math.floor(goalCap(dayGoal, score) * (KNACK[i % KNACK.length] ?? 0.5));

const NAMES: [string, number, number, CharacterId][] = [
  ['gemgoblin', 41, 74_200, 'puff'],
  ['Tiny_Tape_Dodger', 37, 69_900, 'volt'],
  ['hop_scotch_99', 33, 61_300, 'leapkin'],
  ['notabomb', 29, 58_800, 'duke'],
  ['pixelpancake', 24, 47_100, 'mochi'],
  ['ruler_of_rulers', 21, 44_000, 'ember'],
  ['LeapYearLarry', 17, 35_500, 'leapkin'],
  ['mochi_enjoyer', 12, 26_400, 'mochi'],
  ['xX_HopLord_Xx', 9, 21_900, 'volt'],
  ['sticky_fingers', 6, 15_200, 'puff'],
  ['quiet_quokka', 4, 11_800, 'leapkin'],
  ['a_very_long_username_x', 2, 7_400, 'puff'],
];

const board: BoardRow[] = empty
  ? []
  : NAMES.map(([username, score, timeMs, character], i) => ({
      username,
      score,
      timeMs,
      character,
      day: postDay,
      goal: mockGoal(score, i),
    }));

const allTime: BoardRow[] = empty
  ? []
  : NAMES.slice(0, 10).map(([username, score, timeMs, character], i) => ({
      username,
      score: score + 12 - i,
      timeMs: timeMs + 9000,
      character,
      day: Math.max(1, today - (i % 3)),
      goal: 0,
    }));

// Drifters: bugs squashed and how long their car lasted (3:00 = survived).
const DRIFTERS: [string, number, number, CharacterId][] = [
  ['skid_marks', 702, 180_000, 'volt'],
  ['gemgoblin', 455, 148_200, 'puff'],
  ['handbrake_hank', 410, 139_300, 'duke'],
  ['bugzapper3000', 318, 112_800, 'ember'],
  ['pixelpancake', 271, 96_400, 'mochi'],
  ['drift_king_kev', 240, 88_000, 'leapkin'],
  ['notabomb', 176, 69_600, 'duke'],
  ['sticky_fingers', 133, 52_100, 'puff'],
  ['quiet_quokka', 61, 31_900, 'leapkin'],
];

// Brawlers: stickies peeled and how long they lasted (3:00 = survived).
const BRAWLERS: [string, number, number, CharacterId][] = [
  ['peel_me_maybe', 118, 180_000, 'ember'],
  ['note_ninja', 104, 171_400, 'volt'],
  ['sticky_fingers', 87, 152_900, 'puff'],
  ['paper_pat', 73, 131_200, 'mochi'],
  ['gemgoblin', 66, 118_600, 'puff'],
  ['desk_duke', 52, 97_300, 'duke'],
  ['quiet_quokka', 41, 81_000, 'leapkin'],
  ['unstuck_chuck', 33, 64_500, 'leapkin'],
];

/** A timed mode's day board, and an all-time board a little ahead of it. */
const timedBoards = (names: [string, number, number, CharacterId][]): { today: BoardRow[]; all: BoardRow[] } => ({
  today: empty
    ? []
    : names.map(([username, score, timeMs, character]) => ({ username, score, timeMs, character, day: postDay, goal: 0 })),
  all: empty
    ? []
    : names.slice(0, 8).map(([username, score, timeMs, character], i) => ({
        username,
        score: score + 9 - i,
        timeMs: Math.min(180_000, timeMs + 12_000),
        character,
        day: Math.max(1, today - (i % 2)),
        goal: 0,
      })),
});

const boards: Record<RunMode, { today: BoardRow[]; all: BoardRow[] }> = {
  hop: { today: board, all: allTime },
  drift: timedBoards(DRIFTERS),
  brawl: timedBoards(BRAWLERS),
};

type MockState = {
  triesLeft: Record<RunMode, number>;
  streak: number;
  bestToday: Record<RunMode, RunResult | null>;
  profile: Profile;
  /** Best ranked drift and brawl runs (they open Turbo and Inky). */
  bestTimed: { drift: number; brawl: number };
  tokens: Map<string, { ranked: boolean; used: boolean; mode: RunMode }>;
  ranStreakToday: boolean;
  stickers: StickerEntry[];
};

const firstTries = anon || past ? 0 : startTries;

const state: MockState = {
  triesLeft: { hop: firstTries, drift: firstTries, brawl: firstTries },
  streak: anon ? 0 : 2,
  bestToday: { hop: null, drift: null, brawl: null },
  profile: { character: 'leapkin', unlocked: unlockedFor(18, 2), bestEver: 18, longestStreak: 2 },
  bestTimed: { drift: 0, brawl: 0 },
  tokens: new Map(),
  ranStreakToday: false,
  stickers: anon
    ? []
    : [7, 4, 3, 1]
        .map((ago, i) => ({ day: today - ago, gems: 9 + i * 7, goal: mockGoal(9 + i * 7, i) }))
        .filter((s) => s.day >= 1),
};

function delay<T>(value: T): Promise<T> {
  const ms = slow ? 1500 : 120 + Math.random() * 260;
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/** Hop: today's board ranks the day's stat first; all-time ranks gems. Drift and brawl: the score, then the longer run. */
function sorted(rows: BoardRow[], byGoal: boolean, mode: RunMode = 'hop'): BoardRow[] {
  if (isTimed(mode)) return [...rows].sort((a, b) => b.score - a.score || b.timeMs - a.timeMs);
  return [...rows].sort((a, b) => (byGoal ? b.goal - a.goal : 0) || b.score - a.score || a.timeMs - b.timeMs);
}

function better(a: RunResult, b: RunResult, mode: RunMode = 'hop'): boolean {
  if (isTimed(mode)) return a.score !== b.score ? a.score > b.score : a.timeMs > b.timeMs;
  const ga = a.goal ?? 0;
  const gb = b.goal ?? 0;
  return ga !== gb ? ga > gb : a.score !== b.score ? a.score > b.score : a.timeMs < b.timeMs;
}

function entries(rows: BoardRow[], withDay: boolean, mode: RunMode = 'hop'): LeaderboardEntry[] {
  return sorted(rows, !withDay, mode).map((r, i) => {
    const e: LeaderboardEntry = {
      rank: i + 1,
      username: r.username,
      score: r.score,
      timeMs: r.timeMs,
      character: r.character,
      snoovatarUrl: '',
    };
    if (withDay) e.day = r.day;
    else if (mode === 'hop') e.goal = r.goal;
    return e;
  });
}

function rankOf(rows: BoardRow[], name: string, mode: RunMode = 'hop'): number | null {
  const i = sorted(rows, true, mode).findIndex((r) => r.username === name);
  return i < 0 ? null : i + 1;
}

/** Puts the run on the board if it beats the player's row there. */
function submit(rows: BoardRow[], row: BoardRow, mode: RunMode): void {
  const mine = rows.find((r) => r.username === row.username);
  if (!mine) rows.push(row);
  else if (better(row, mine, mode)) Object.assign(mine, row);
}

function circleTrack(seed: number, gems: number, seconds: number): string {
  const samples: TrackSample[] = [];
  for (let i = 0; i < seconds * 10; i++) {
    const t = i / 10;
    samples.push({
      // the floor is x +-80, y +-104
      x: Math.sin(t * 0.9 + seed) * 58 + Math.sin(t * 2.3) * 16,
      y: Math.cos(t * 0.7 + seed * 2) * 86,
      h: Math.max(0, Math.sin(t * 5 + seed) * 18),
      s: Math.floor((gems * i) / (seconds * 10)),
    });
  }
  return encodeTrack(samples);
}

export const mockApi: Api = {
  async init(): Promise<InitResponse> {
    if (offline) {
      await delay(null);
      throw new ApiFailure(0, 'offline');
    }
    const rows = entries(board, false);
    const timedInit = (mode: TimedMode): ModeInit => ({
      triesLeft: state.triesLeft[mode],
      bestToday: state.bestToday[mode],
      top3: entries(boards[mode].today, false, mode).slice(0, 3),
    });
    return delay({
      drift: timedInit('drift'),
      brawl: timedInit('brawl'),
      username: anon ? null : ME,
      snoovatarUrl: '',
      today: dayInfo(today),
      postDay,
      isCurrentDay: !past,
      todayPostUrl: past ? 'https://www.reddit.com/r/leapkin_dev/' : null,
      triesLeft: state.triesLeft.hop,
      streak: state.streak,
      bestToday: state.bestToday.hop,
      profile: state.profile,
      top3: rows.slice(0, 3),
      liveCount: empty ? 0 : 3,
      playedToday: board.length,
      stickers: state.stickers,
    });
  },

  async runStart(practice, mode) {
    const ranked = !practice && !anon && !past && state.triesLeft[mode] > 0;
    if (ranked && !unlimited) state.triesLeft[mode]--;
    const token = `mock-${mode}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    state.tokens.set(token, { ranked, used: false, mode });
    const info = dayInfo(postDay);
    const config: RunConfig = {
      mode,
      seed: info.seed,
      day: postDay,
      ranked,
      character: state.profile.character,
      ...dayConfigParts(info),
    };
    const res: Awaited<ReturnType<Api['runStart']>> = { runToken: token, ranked, triesLeft: state.triesLeft[mode], config };
    if (!practice && !ranked) res.reason = anon ? 'login' : past ? 'past_day' : 'no_tries';
    return delay(res);
  },

  async runFinish(req): Promise<FinishResponse> {
    const tok = state.tokens.get(req.runToken);
    if (!tok || tok.used) throw new ApiFailure(409, 'Run already counted');
    tok.used = true;
    const mode = tok.mode;
    const timed = isTimed(mode);
    const goal = timed ? 0 : Math.min(Math.max(0, Math.round(req.goal)), goalCap(dayGoal, req.score));
    const run: RunResult = timed ? { score: req.score, timeMs: req.timeMs } : { score: req.score, timeMs: req.timeMs, goal };
    const before = state.profile.unlocked;
    const rows = boards[mode];
    let rank: number | null = null;
    let prevRank: number | null = null;
    let percentile: number | null = null;
    if (tok.ranked) {
      prevRank = rankOf(rows.today, ME, mode);
      const row = { username: ME, score: req.score, timeMs: req.timeMs, character: req.character, day: postDay, goal };
      submit(rows.today, row, mode);
      if (timed) submit(rows.all, { ...row, day: today }, mode);
      rank = rankOf(rows.today, ME, mode);
      const others = rows.today.length - 1;
      percentile = others <= 0 ? 100 : Math.round((100 * (rows.today.length - (rank ?? rows.today.length))) / others);
      const best = state.bestToday[mode];
      if (!best || better(run, best, mode)) state.bestToday[mode] = run;
      if (!state.ranStreakToday) {
        state.ranStreakToday = true;
        state.streak++;
      }
      // Only hop moves bestEver; the streak counts every mode.
      const bestEver = timed ? state.profile.bestEver : Math.max(state.profile.bestEver, req.score);
      const longestStreak = Math.max(state.profile.longestStreak, state.streak);
      if (mode !== 'hop') state.bestTimed[mode] = Math.max(state.bestTimed[mode], req.score);
      const unlocked = unlockedFor(bestEver, longestStreak, state.bestTimed.drift, state.bestTimed.brawl);
      state.profile = { ...state.profile, bestEver, longestStreak, unlocked };
    }
    const newUnlocks = state.profile.unlocked.filter((c) => !before.includes(c));
    // Any finished hop run on a live day earns its sticker (practice too); drift and brawl never do.
    let newSticker = false;
    if (!anon && !past && !timed) {
      const st = state.stickers.find((x) => x.day === postDay);
      if (!st) {
        state.stickers = [...state.stickers, { day: postDay, gems: req.score, goal }];
        newSticker = true;
      } else {
        st.gems = Math.max(st.gems, req.score);
        st.goal = Math.max(st.goal, goal);
      }
    }
    return delay({
      mode,
      ranked: tok.ranked,
      score: req.score,
      rank,
      prevRank,
      percentile,
      bestToday: state.bestToday[mode],
      streak: state.streak,
      triesLeft: state.triesLeft[mode],
      newUnlocks,
      goal,
      newSticker,
    });
  },

  async leaderboard(scope, mode) {
    const rows = scope === 'all' ? boards[mode].all : boards[mode].today;
    const all = entries(rows, scope === 'all', mode);
    const me = all.find((e) => e.username === ME) ?? null;
    return delay({ top: all.slice(0, 10), me, total: all.length });
  },

  async ghosts() {
    const ghosts: GhostTrack[] = empty
      ? []
      : [
          { name: 'gemgoblin', character: 'puff', track: circleTrack(1, 41, 74), score: 41, tag: 'TOP' },
          { name: 'notabomb', character: 'duke', track: circleTrack(2, 29, 58), score: 29, tag: 'RIVAL' },
          { name: 'pixelpancake', character: 'mochi', track: circleTrack(3, 24, 47), score: 24, tag: 'RECENT' },
        ];
    const stamps: [number, number][] = [];
    for (let i = 0; i < (empty ? 0 : 24); i++) {
      stamps.push([Math.round(Math.sin(i * 7.1) * 74), Math.round(Math.cos(i * 3.7) * 98)]);
    }
    return delay({ ghosts, stamps });
  },

  async profile(character) {
    if (anon) throw new ApiFailure(401, 'Log in to pick a character');
    if (!state.profile.unlocked.includes(character)) throw new ApiFailure(403, 'That character is still locked');
    state.profile = { ...state.profile, character };
    return delay(state.profile);
  },

  async live() {
    return delay({ liveCount: empty ? 1 : 4 });
  },

  async share() {
    if (anon) throw new ApiFailure(401, 'Log in to share');
    return delay({ ok: true });
  },

  async player(name) {
    // Bests come from the all-time boards; the rest is made up from the name.
    const best = (mode: RunMode): number => boards[mode].all.find((r) => r.username === name)?.score ?? 0;
    const row = (['hop', 'drift', 'brawl'] as const)
      .flatMap((m) => [...boards[m].all, ...boards[m].today])
      .find((r) => r.username === name);
    if (!row) throw new ApiFailure(404, 'No stats for that player yet');
    const me = name === ME;
    const seed = [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7);
    const longestStreak = me ? state.profile.longestStreak : 1 + (seed % Math.max(1, Math.min(6, today)));
    const streak = me ? state.streak : Math.min(longestStreak, seed % 4);
    const bestHop = me ? state.profile.bestEver : best('hop');
    const bestDrift = me ? Math.max(state.bestTimed.drift, best('drift')) : best('drift');
    const bestBrawl = me ? Math.max(state.bestTimed.brawl, best('brawl')) : best('brawl');
    const stats: PlayerStats = {
      username: name,
      character: me ? state.profile.character : row.character,
      streak,
      longestStreak,
      stickers: me ? state.stickers.length : Math.min(today, 1 + (seed % 5)),
      bestHop,
      bestDrift,
      bestBrawl,
      unlocked: Math.max(
        unlockedFor(bestHop, longestStreak, bestDrift, bestBrawl).length,
        me ? state.profile.unlocked.length : 0
      ),
      characters: CHARACTERS.length,
    };
    return delay(stats);
  },
};
