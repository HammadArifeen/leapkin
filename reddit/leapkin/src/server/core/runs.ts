import {
  DRIFT_RUN_MS,
  MAX_RANKED_TRIES,
  UNLIMITED_TRIES,
  isRunMode,
  isTimed,
  type CharacterId,
  type FinishResponse,
  type RunConfig,
  type RunMode,
  type RunStartReason,
  type RunStartResponse,
  type TimedMode,
} from '../../shared/api.ts';
import { isCharacterId } from '../../shared/characters.ts';
import { dayConfigParts, dayInfo, goalCap } from '../../shared/days.ts';
import { decodeTrack } from '../../shared/track.ts';
import { addStamp, saveGhost, touchRecent } from './ghosts.ts';
import { asRecord } from './json.ts';
import { DAY_SECONDS, keys } from './keys.ts';
import {
  allTimeBoard,
  allTimeBoardFor,
  bestOf,
  dayBoard,
  dayBoardFor,
  packDay,
  packDrift,
  packScore,
  percentileFor,
  rankOf,
  submitToBoard,
  type Board,
  type BoardMeta,
} from './leaderboard.ts';
import type { PostDay } from './posts.ts';
import { loadProfile, saveProfile, unlockedOf, type StoredProfile } from './profile.ts';
import { awardSticker } from './stickers.ts';
import type { Store } from './store.ts';
import { applyRankedRun, currentStreak } from './streak.ts';

export class HttpError extends Error {
  readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 429;
  constructor(status: HttpError['status'], message: string) {
    super(message);
    this.status = status;
  }
}

export type Viewer = {
  userId: string | null;
  username: string | null;
  snoovatarUrl: string;
};

/** Ranked tokens live this long; a run is at most a few minutes. */
const RUN_TTL = 6 * 3600;
/** A ranked run must average at least 0.4 s per gem. */
const MS_PER_GEM_MIN = 400;
/** Slack between the claimed run time and the server's start->finish time. */
const CLOCK_SLACK_MS = 5000;
/** A drift or brawl run can't score more than one kill per 50 ms on average. */
const MS_PER_KILL_MIN = 50;
const MAX_TRACK_CHARS = 20_000;

const randomId = (): string => crypto.randomUUID().replace(/-/g, '');

/** Reddit usernames (lower case) with unlimited ranked tries: the developer. */
const UNLIMITED_TRY_USERS: ReadonlySet<string> = new Set(['codexcorner']);

export const hasUnlimitedTries = (username: string | null): boolean =>
  username !== null && UNLIMITED_TRY_USERS.has(username.toLowerCase());

/** Each mode counts its own ranked tries. */
const triesKey = (mode: RunMode, day: number, userId: string): string =>
  mode === 'drift'
    ? keys.driftTries(day, userId)
    : mode === 'brawl'
      ? keys.brawlTries(day, userId)
      : keys.tries(day, userId);

export const triesUsed = async (store: Store, day: number, userId: string, mode: RunMode = 'hop'): Promise<number> =>
  Number((await store.get(triesKey(mode, day, userId))) ?? '0') || 0;

/** Ranked tries left in `mode` on this post right now (0 when logged out or on a past day). */
export const triesLeftFor = async (
  store: Store,
  viewer: Viewer,
  pd: PostDay,
  mode: RunMode = 'hop'
): Promise<number> => {
  if (!viewer.userId || !pd.isCurrentDay) return 0;
  if (hasUnlimitedTries(viewer.username)) return UNLIMITED_TRIES;
  return Math.max(0, MAX_RANKED_TRIES - (await triesUsed(store, pd.postDay, viewer.userId, mode)));
};

const configFor = (mode: RunMode, day: number, ranked: boolean, profile: StoredProfile): RunConfig => {
  const info = dayInfo(day);
  return { mode, seed: info.seed, day, ranked, character: profile.character, ...dayConfigParts(info) };
};

/**
 * Practice tokens are stateless, so they carry the day and the mode:
 * `p_<day>_<id>` is hop (the format from before modes), `pd_<day>_<id>` drift
 * and `pb_<day>_<id>` brawl.
 */
const PRACTICE_PREFIX: Readonly<Record<RunMode, string>> = { hop: 'p', drift: 'pd', brawl: 'pb' };

export const practiceToken = (mode: RunMode, day: number): string =>
  `${PRACTICE_PREFIX[mode]}_${day}_${randomId()}`;

export const parsePracticeToken = (token: string): { mode: RunMode; day: number } | null => {
  const m = /^p([db]?)_(-?\d+)_[A-Za-z0-9]+$/.exec(token);
  if (!m) return null;
  return { mode: m[1] === 'd' ? 'drift' : m[1] === 'b' ? 'brawl' : 'hop', day: Number(m[2]) };
};

/** `POST /run/start`. A ranked start uses up one of the mode's tries right away. */
export const startRun = async (
  store: Store,
  viewer: Viewer,
  pd: PostDay,
  practice: boolean,
  now: Date,
  mode: RunMode = 'hop'
): Promise<RunStartResponse> => {
  const day = pd.postDay;
  const profile = await loadProfile(store, viewer.userId);
  let reason: RunStartReason | undefined;
  if (!practice) {
    if (!pd.isCurrentDay) reason = 'past_day';
    else if (!viewer.userId) reason = 'login';
    else {
      const key = triesKey(mode, day, viewer.userId);
      const used = await store.incrBy(key, 1);
      await store.expire(key, 3 * DAY_SECONDS);
      const unlimited = hasUnlimitedTries(viewer.username);
      if (used <= MAX_RANKED_TRIES || unlimited) {
        const runToken = `r_${randomId()}`;
        await store.hSet(keys.run(runToken), {
          u: viewer.userId,
          day: String(day),
          at: String(now.getTime()),
          m: mode,
        });
        await store.expire(keys.run(runToken), RUN_TTL);
        return {
          runToken,
          ranked: true,
          triesLeft: unlimited ? UNLIMITED_TRIES : MAX_RANKED_TRIES - used,
          config: configFor(mode, day, true, profile),
        };
      }
      reason = 'no_tries';
    }
  }
  const res: RunStartResponse = {
    runToken: practiceToken(mode, day),
    ranked: false,
    triesLeft: await triesLeftFor(store, viewer, pd, mode),
    config: configFor(mode, day, false, profile),
  };
  if (reason) res.reason = reason;
  return res;
};

export type FinishInput = {
  runToken: string;
  score: number;
  timeMs: number;
  track: string;
  death: [number, number] | null;
  character: unknown;
  /** The day's stat as the game counted it (capped by `goalCap` on finish). */
  goal: number;
};

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validates the `/run/finish` body (throws 400). */
export const parseFinish = (body: unknown): FinishInput => {
  if (typeof body !== 'object' || body === null) throw new HttpError(400, 'Expected a JSON object');
  const b = asRecord(body);
  if (typeof b.runToken !== 'string' || b.runToken.length === 0 || b.runToken.length > 100)
    throw new HttpError(400, 'runToken is required');
  if (!isNum(b.score) || !Number.isInteger(b.score) || b.score < 0 || b.score > 100_000)
    throw new HttpError(400, 'score must be a whole number of gems');
  if (!isNum(b.timeMs) || b.timeMs < 0) throw new HttpError(400, 'timeMs must be a positive number');
  if (typeof b.track !== 'string' || b.track.length > MAX_TRACK_CHARS)
    throw new HttpError(400, 'track must be a base64 string');
  const d = b.death;
  const death: [number, number] | null =
    Array.isArray(d) && d.length === 2 && isNum(d[0]) && isNum(d[1]) ? [d[0], d[1]] : null;
  const goal = isNum(b.goal) && b.goal >= 0 ? Math.min(Math.round(b.goal), 100_000) : 0;
  return {
    runToken: b.runToken,
    score: b.score,
    timeMs: Math.round(b.timeMs),
    track: b.track,
    death,
    character: b.character,
    goal,
  };
};

/** The run's stat, no higher than its gems allow. */
const cappedGoal = (day: number, score: number, goal: number): number =>
  Math.min(goal, goalCap(dayInfo(day).twist.goal, score));

/** A finished run earns the day's sticker while that day is live. */
const stickerFor = async (
  store: Store,
  userId: string | null,
  pd: PostDay,
  day: number,
  score: number,
  goal: number
): Promise<boolean> => {
  if (!userId || day !== pd.today) return false;
  return awardSticker(store, userId, day, score, goal);
};

const unrankedResult = async (
  store: Store,
  viewer: Viewer,
  pd: PostDay,
  day: number,
  score: number,
  rawGoal: number
): Promise<FinishResponse> => {
  const profile = await loadProfile(store, viewer.userId);
  const goal = cappedGoal(day, score, rawGoal);
  const newSticker = await stickerFor(store, viewer.userId, pd, day, score, goal);
  return {
    mode: 'hop',
    ranked: false,
    score,
    rank: null,
    prevRank: null,
    percentile: null,
    bestToday: await bestOf(store, dayBoard(day), viewer.userId),
    streak: currentStreak(profile, pd.today),
    triesLeft: await triesLeftFor(store, viewer, pd),
    newUnlocks: [],
    goal,
    newSticker,
  };
};

/** Drift or brawl practice: no board, no sticker, no stat. */
const unrankedTimedResult = async (
  store: Store,
  viewer: Viewer,
  pd: PostDay,
  mode: TimedMode,
  day: number,
  score: number
): Promise<FinishResponse> => {
  const profile = await loadProfile(store, viewer.userId);
  return {
    mode,
    ranked: false,
    score,
    rank: null,
    prevRank: null,
    percentile: null,
    bestToday: await bestOf(store, dayBoardFor(mode, day), viewer.userId),
    streak: currentStreak(profile, pd.today),
    triesLeft: await triesLeftFor(store, viewer, pd, mode),
    newUnlocks: [],
    goal: 0,
    newSticker: false,
  };
};

/** Throws 422 when a ranked run's numbers can't be real. */
const checkSanity = (mode: RunMode, input: FinishInput, startedAt: number, now: Date): void => {
  const { score, timeMs, track } = input;
  // Brawl records no track (the game sends ''); hop's is its ghost and drift always has one.
  if (mode !== 'brawl' && decodeTrack(track).length === 0) throw new HttpError(422, 'Run has no track');
  if (isTimed(mode)) {
    if (timeMs > DRIFT_RUN_MS + CLOCK_SLACK_MS) throw new HttpError(422, `A ${mode} run lasts 3:00 at most`);
    if (score > timeMs / MS_PER_KILL_MIN)
      throw new HttpError(422, `Too many ${mode === 'brawl' ? 'stickies' : 'bugs'} for the run time`);
  } else if (score > timeMs / MS_PER_GEM_MIN) {
    throw new HttpError(422, 'Too many gems for the run time');
  }
  if (Number.isFinite(startedAt) && timeMs > now.getTime() - startedAt + CLOCK_SLACK_MS)
    throw new HttpError(422, 'Run time is longer than the run');
};

type RankedRun = {
  userId: string;
  day: number;
  character: CharacterId;
  meta: BoardMeta;
  profile: StoredProfile;
};

/** Hop: today's board ranks the day's stat, all-time ranks gems; ghost, stamp and sticker. */
const submitHop = async (
  store: Store,
  pd: PostDay,
  r: RankedRun,
  input: FinishInput,
  now: Date
): Promise<{ board: Board; goal: number; newSticker: boolean; bestEver: number }> => {
  const { userId, day, character, meta } = r;
  const { score, timeMs, track } = input;
  const goal = cappedGoal(day, score, input.goal);
  const board = dayBoard(day);
  if (await submitToBoard(store, board, userId, packDay(goal, score, timeMs), meta)) {
    await saveGhost(store, day, userId, { name: meta.name, character, track, score, timeMs });
  }
  await submitToBoard(store, allTimeBoard(), userId, packScore(score, timeMs), meta);
  const newSticker = await stickerFor(store, userId, pd, day, score, goal);
  await touchRecent(store, day, userId, now.getTime());
  if (input.death) await addStamp(store, day, input.death[0], input.death[1]);
  return { board, goal, newSticker, bestEver: Math.max(r.profile.bestEver, score) };
};

/**
 * Drift and brawl: kills then the longer run, on the mode's own boards. No
 * ghost, stamp or sticker; bestEver stays hop's.
 */
const submitTimed = async (store: Store, mode: TimedMode, r: RankedRun, input: FinishInput): Promise<Board> => {
  const packed = packDrift(input.score, input.timeMs);
  const board = dayBoardFor(mode, r.day);
  await submitToBoard(store, board, r.userId, packed, r.meta);
  await submitToBoard(store, allTimeBoardFor(mode), r.userId, packed, r.meta);
  return board;
};

/**
 * `POST /run/finish`. Ranked tokens are single-use and carry their day and
 * mode, so a run that ends after midnight still scores on the day it started.
 * Throws HttpError (401/403/409/422) for rejected finishes.
 */
export const finishRun = async (
  store: Store,
  viewer: Viewer,
  pd: PostDay,
  input: FinishInput,
  now: Date
): Promise<FinishResponse> => {
  const { runToken, score } = input;

  const practice = parsePracticeToken(runToken);
  if (practice && isTimed(practice.mode))
    return unrankedTimedResult(store, viewer, pd, practice.mode, practice.day, score);
  if (practice) return unrankedResult(store, viewer, pd, practice.day, score, input.goal);
  if (!runToken.startsWith('r_')) throw new HttpError(409, 'Unknown run');

  const run = (await store.hGetAll(keys.run(runToken))) ?? {};
  if (!run.u) throw new HttpError(409, 'Run not found, expired or already finished');
  if (!viewer.userId) throw new HttpError(401, 'Log in to submit ranked runs');
  if (run.u !== viewer.userId) throw new HttpError(403, 'Not your run');
  // Claim the token before anything else: a second submit gets 409.
  if ((await store.hIncrBy(keys.run(runToken), 'used', 1)) !== 1)
    throw new HttpError(409, 'Run already finished');

  const userId = viewer.userId;
  const day = Number(run.day);
  // Tokens from before modes have no `m`: they are hop runs.
  const mode: RunMode = isRunMode(run.m) ? run.m : 'hop';
  checkSanity(mode, input, Number(run.at), now);

  const profile = await loadProfile(store, userId);
  const unlockedBefore = unlockedOf(profile);
  const character =
    isCharacterId(input.character) && unlockedBefore.includes(input.character)
      ? input.character
      : profile.character;
  const meta = { name: viewer.username ?? 'someone', character, snoovatarUrl: viewer.snoovatarUrl, day };
  const ranked: RankedRun = { userId, day, character, meta, profile };

  const prevRank = await rankOf(store, dayBoardFor(mode, day), userId);
  const hop = isTimed(mode) ? null : await submitHop(store, pd, ranked, input, now);
  const board = isTimed(mode) ? await submitTimed(store, mode, ranked, input) : (hop?.board ?? dayBoard(day));

  // Every mode keeps the day streak going. Each mode's best run opens its own
  // character: bestEver is hop's; drift's and brawl's bests live on their boards.
  const next: StoredProfile = {
    ...profile,
    ...applyRankedRun(profile, day),
    bestEver: hop ? hop.bestEver : profile.bestEver,
    bestDrift: mode === 'drift' ? Math.max(profile.bestDrift, score) : profile.bestDrift,
    bestBrawl: mode === 'brawl' ? Math.max(profile.bestBrawl, score) : profile.bestBrawl,
  };
  await saveProfile(store, userId, next);
  const newUnlocks = unlockedOf(next).filter((c) => !unlockedBefore.includes(c));

  const rank = await rankOf(store, board, userId);
  const total = await store.zCard(board.board);
  return {
    mode,
    ranked: true,
    score,
    rank,
    prevRank,
    percentile: rank === null ? null : percentileFor(rank, total),
    bestToday: await bestOf(store, board, userId),
    streak: currentStreak(next, pd.today),
    triesLeft: await triesLeftFor(store, viewer, pd, mode),
    newUnlocks,
    goal: hop ? hop.goal : 0,
    newSticker: hop ? hop.newSticker : false,
  };
};
