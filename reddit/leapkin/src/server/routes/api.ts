import { Hono } from 'hono';
import { context, realtime, reddit } from '@devvit/web/server';
import {
  DRIFT_RUN_MS,
  liveChannel,
  type ApiError,
  type FinishResponse,
  type GhostsResponse,
  type InitResponse,
  type LeaderboardResponse,
  type LivePlayer,
  type LiveResponse,
  type PlayerStats,
  type Profile,
  type RunStartResponse,
  type ShareResponse,
} from '../../shared/api.ts';
import { isCharacterId } from '../../shared/characters.ts';
import { dayInfo, dayNumberFor, goalCap } from '../../shared/days.ts';
import { asRecord } from '../core/json.ts';
import { keys, DAY_SECONDS } from '../core/keys.ts';
import { liveCount, markLive } from '../core/live.ts';
import { parsePlayerName, playerStats } from '../core/player.ts';
import { getPostRecord, resolvePostDay, todayPostUrl, type PostDay } from '../core/posts.ts';
import { loadProfile, setCharacter } from '../core/profile.ts';
import { HttpError, finishRun, parseFinish, startRun, type Viewer } from '../core/runs.ts';
import { MAX_SHARES_PER_DAY, brawlShareText, driftShareText, shareText } from '../core/share.ts';
import { currentStreak } from '../core/streak.ts';
import { ghostsView, initData, leaderboardView, parseMode, parseScope } from '../core/views.ts';
import { store } from '../posting.ts';

export const api = new Hono();

const viewer = async (): Promise<Viewer> => {
  const userId = context.userId ?? null;
  let username = context.username ?? null;
  if (userId && !username) username = (await reddit.getCurrentUsername()) ?? null;
  return { userId, username, snoovatarUrl: context.snoovatar ?? '' };
};

const postDay = async (now: Date): Promise<PostDay> =>
  resolvePostDay(await getPostRecord(store, context.postId), dayNumberFor(now));

const body = async (req: { json(): Promise<unknown> }): Promise<Record<string, unknown>> => {
  const b: unknown = await req.json().catch(() => null);
  if (typeof b !== 'object' || b === null || Array.isArray(b)) throw new HttpError(400, 'Expected a JSON object');
  return asRecord(b);
};

const num = (v: unknown, min: number, max: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  return Math.min(max, Math.max(min, n));
};

api.onError((err, c) => {
  if (err instanceof HttpError) return c.json<ApiError>({ error: err.message }, err.status);
  console.error(`API error on ${c.req.method} ${c.req.path}:`, err);
  return c.json<ApiError>({ error: 'Something went wrong' }, 500);
});

api.get('/init', async (c) => {
  const now = new Date();
  const [pd, v] = await Promise.all([postDay(now), viewer()]);
  const url = await todayPostUrl(store, pd.today);
  return c.json<InitResponse>(await initData(store, v, pd, url, now));
});

api.post('/run/start', async (c) => {
  const now = new Date();
  const b = await body(c.req);
  return c.json<RunStartResponse>(
    await startRun(store, await viewer(), await postDay(now), b.practice === true, now, parseMode(b.mode))
  );
});

api.post('/run/finish', async (c) => {
  const now = new Date();
  const input = parseFinish(await body(c.req));
  return c.json<FinishResponse>(await finishRun(store, await viewer(), await postDay(now), input, now));
});

api.get('/leaderboard', async (c) => {
  const pd = await postDay(new Date());
  return c.json<LeaderboardResponse>(
    await leaderboardView(store, await viewer(), pd, parseScope(c.req.query('scope')), parseMode(c.req.query('mode')))
  );
});

api.get('/player', async (c) => {
  const name = parsePlayerName(c.req.query('name'));
  if (!name) throw new HttpError(400, 'Unknown player');
  const stats = await playerStats(store, name, dayNumberFor(new Date()), parseMode(c.req.query('mode')));
  if (!stats) throw new HttpError(404, 'No stats for that player yet');
  return c.json<PlayerStats>(stats);
});

api.get('/ghosts', async (c) => {
  const pd = await postDay(new Date());
  return c.json<GhostsResponse>(await ghostsView(store, await viewer(), pd));
});

api.post('/profile', async (c) => {
  const b = await body(c.req);
  const v = await viewer();
  if (!v.userId) throw new HttpError(401, 'Log in to pick a character');
  if (!isCharacterId(b.character)) throw new HttpError(400, 'Unknown character');
  const profile = await setCharacter(store, v.userId, b.character);
  if (!profile) throw new HttpError(403, 'That character is still locked');
  return c.json<Profile>(profile);
});

api.post('/live', async (c) => {
  const now = new Date();
  const b = await body(c.req);
  const v = await viewer();
  const pd = await postDay(now);
  if (!v.userId) return c.json<LiveResponse>({ liveCount: await liveCount(store, pd.postDay, now.getTime()) });
  const player: LivePlayer = {
    id: v.userId,
    name: v.username ?? 'someone',
    character: isCharacterId(b.character) ? b.character : 'leapkin',
    x: Math.round(num(b.x, -200, 200)),
    y: Math.round(num(b.y, -200, 200)),
    h: Math.round(num(b.h, 0, 255)),
    s: Math.round(num(b.s, 0, 9999)),
  };
  const count = await markLive(store, pd.postDay, v.userId, now.getTime());
  try {
    await realtime.send(liveChannel(pd.postDay), player);
  } catch (err) {
    console.warn('Realtime relay failed:', err);
  }
  return c.json<LiveResponse>({ liveCount: count });
});

api.post('/share', async (c) => {
  const now = new Date();
  const b = await body(c.req);
  const v = await viewer();
  if (!v.userId || !v.username) throw new HttpError(401, 'Log in to share');
  const postId = context.postId;
  if (!postId) throw new HttpError(400, 'No post to comment on');
  const score = Math.round(num(b.score, 0, 9999));
  const pd = await postDay(now);
  const mode = parseMode(b.mode);
  const goal = Math.min(Math.round(num(b.goal, 0, 9999)), goalCap(dayInfo(pd.postDay).twist.goal, score));
  const timeMs = Math.round(num(b.timeMs, 0, DRIFT_RUN_MS));

  const shareKey = keys.shares(pd.today, v.userId);
  const n = await store.incrBy(shareKey, 1);
  await store.expire(shareKey, 2 * DAY_SECONDS);
  if (n > MAX_SHARES_PER_DAY) throw new HttpError(429, 'That is enough sharing for today');

  const streak = currentStreak(await loadProfile(store, v.userId), pd.today);
  const username = v.username;
  const text = (asUser: boolean) =>
    mode === 'hop'
      ? shareText({ username, day: pd.postDay, score, goal, streak, asUser })
      : (mode === 'brawl' ? brawlShareText : driftShareText)({
          username,
          day: pd.postDay,
          kills: score,
          timeMs,
          streak,
          asUser,
        });
  try {
    await reddit.submitComment({ id: postId, text: text(true), runAs: 'USER' });
  } catch (err) {
    console.warn('Comment as user failed, posting as the app:', err);
    await reddit.submitComment({ id: postId, text: text(false), runAs: 'APP' });
  }
  return c.json<ShareResponse>({ ok: true });
});
