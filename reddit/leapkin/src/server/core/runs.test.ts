import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNLIMITED_TRIES, isRunMode, isTimed, type RunMode } from '../../shared/api.ts';
import { dayNumberFor, mapForDay, seedForDay, twistForDay } from '../../shared/days.ts';
import { encodeTrack } from '../../shared/track.ts';
import { brawlAllTimeBoard, brawlDayBoard, dayBoard, driftAllTimeBoard, driftDayBoard, rankOf } from './leaderboard.ts';
import { resolvePostDay, type PostDay } from './posts.ts';
import { loadProfile, setCharacter } from './profile.ts';
import {
  HttpError,
  finishRun,
  parseFinish,
  parsePracticeToken,
  practiceToken,
  startRun,
  type Viewer,
} from './runs.ts';
import { memoryStore, type Store } from './store.ts';
import { initData, leaderboardView, parseMode } from './views.ts';

const alice: Viewer = { userId: 't2_alice', username: 'alice', snoovatarUrl: 'https://x/a.png' };
const bob: Viewer = { userId: 't2_bob', username: 'bob', snoovatarUrl: '' };
const anon: Viewer = { userId: null, username: null, snoovatarUrl: '' };

const at = (iso: string) => new Date(iso);
const hub = (now: Date): PostDay => resolvePostDay(null, dayNumberFor(now));
const track = (n = 50) => encodeTrack(Array.from({ length: n }, (_, i) => ({ x: i, y: 0, h: 0, s: 0 })));

const finishBody = (runToken: string, score: number, timeMs: number, extra: Record<string, unknown> = {}) =>
  parseFinish({ runToken, score, timeMs, track: track(), death: [10, -20], character: 'leapkin', ...extra });

/** Starts and finishes one ranked run `timeMs` long, starting at `start`. */
const play = async (store: Store, v: Viewer, start: Date, score: number, timeMs: number, goal = 0, mode: RunMode = 'hop') => {
  const s = await startRun(store, v, hub(start), false, start, mode);
  assert.equal(s.ranked, true);
  const end = new Date(start.getTime() + timeMs + 100);
  return finishRun(store, v, hub(end), finishBody(s.runToken, score, timeMs, { goal }), end);
};

/** One ranked drift run: `kills` bugs in `timeMs`. */
const drift = (store: Store, v: Viewer, start: Date, kills: number, timeMs: number) =>
  play(store, v, start, kills, timeMs, 0, 'drift');

const rejects = async (p: Promise<unknown>, status: number) =>
  assert.rejects(p, (e: unknown) => e instanceof HttpError && e.status === status);

void test('3 ranked tries a day; the 4th start is unranked with triesLeft 0', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const tries = [];
  for (let i = 0; i < 3; i++) tries.push(await startRun(store, alice, hub(now), false, now));
  assert.deepEqual(tries.map((t) => [t.ranked, t.triesLeft]), [[true, 2], [true, 1], [true, 0]]);
  const fourth = await startRun(store, alice, hub(now), false, now);
  assert.equal(fourth.ranked, false);
  assert.equal(fourth.triesLeft, 0);
  assert.equal(fourth.reason, 'no_tries');
  assert.equal(fourth.config.ranked, false);
  // Next UTC day: fresh tries.
  const tomorrow = at('2026-12-08T00:00:01Z');
  assert.equal((await startRun(store, alice, hub(tomorrow), false, tomorrow)).triesLeft, 2);
});

void test('the developer account has unlimited ranked tries; everyone else still gets 3', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const dev: Viewer = { userId: 't2_dev', username: 'CodexCorner', snoovatarUrl: '' };
  for (let i = 0; i < 6; i++) {
    const s = await startRun(store, dev, hub(now), false, now);
    assert.equal(s.ranked, true);
    assert.equal(s.triesLeft, UNLIMITED_TRIES);
  }
  const later = new Date(now.getTime() + 20_000);
  const f = await finishRun(store, dev, hub(later), finishBody((await startRun(store, dev, hub(now), false, now)).runToken, 5, 10_000), later);
  assert.equal(f.ranked, true);
  assert.equal(f.triesLeft, UNLIMITED_TRIES);
  assert.equal((await initData(store, dev, hub(now), null, now)).triesLeft, UNLIMITED_TRIES);
  // Other players are unaffected.
  for (let i = 0; i < 3; i++) await startRun(store, alice, hub(now), false, now);
  assert.equal((await startRun(store, alice, hub(now), false, now)).ranked, false);
});

void test('practice starts never use tries and carry no reason', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const p = await startRun(store, alice, hub(now), true, now);
  assert.equal(p.ranked, false);
  assert.equal(p.triesLeft, 3);
  assert.equal(p.reason, undefined);
  assert.equal((await startRun(store, alice, hub(now), false, now)).triesLeft, 2);
});

void test('config carries the day seed, twist, desk and the chosen character', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const s = await startRun(store, alice, hub(now), false, now);
  assert.deepEqual(s.config, {
    mode: 'hop',
    seed: seedForDay(2),
    day: 2,
    ranked: true,
    character: 'leapkin',
    twist: twistForDay(2).params,
    twistId: twistForDay(2).id,
    twistName: twistForDay(2).name,
    map: mapForDay(2),
    goalName: twistForDay(2).goal.name,
    goalWord: twistForDay(2).goal.word,
    goalCap: twistForDay(2).goal.cap,
  });
});

void test('logged-out viewer: init works, ranked start says login, practice finish is unranked', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  await play(store, alice, now, 5, 10_000);
  const init = await initData(store, anon, hub(now), null, now);
  assert.equal(init.username, null);
  assert.equal(init.triesLeft, 0);
  assert.equal(init.bestToday, null);
  assert.deepEqual(init.profile, { character: 'leapkin', unlocked: ['leapkin', 'puff', 'volt', 'mochi'], bestEver: 0, longestStreak: 0 });
  assert.equal(init.playedToday, 1);
  assert.equal(init.top3[0]?.username, 'alice');

  const s = await startRun(store, anon, hub(now), false, now);
  assert.equal(s.ranked, false);
  assert.equal(s.reason, 'login');
  const res = await finishRun(store, anon, hub(now), finishBody(s.runToken, 7, 9000), now);
  assert.equal(res.ranked, false);
  assert.equal(res.score, 7);
  assert.equal(res.rank, null);
  assert.equal(await store.zCard(dayBoard(2).board), 1);
});

void test('past-day post: ranked start says past_day, config is that day', async () => {
  const store = memoryStore();
  const now = at('2026-12-08T10:00:00Z');
  const pd = resolvePostDay({ kind: 'daily', day: 1, url: '' }, dayNumberFor(now));
  assert.deepEqual(pd, { today: 3, postDay: 1, isCurrentDay: false });
  const s = await startRun(store, alice, pd, false, now);
  assert.equal(s.ranked, false);
  assert.equal(s.reason, 'past_day');
  assert.equal(s.triesLeft, 0);
  assert.equal(s.config.day, 1);
  assert.equal(s.config.seed, seedForDay(1));
});

void test('a run token is single-use: double submit is rejected with 409 and counted once', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:00:30Z');
  const s = await startRun(store, alice, hub(start), false, start);
  const first = await finishRun(store, alice, hub(end), finishBody(s.runToken, 10, 25_000), end);
  assert.equal(first.ranked, true);
  await rejects(finishRun(store, alice, hub(end), finishBody(s.runToken, 10, 25_000), end), 409);
  await rejects(finishRun(store, alice, hub(end), finishBody(s.runToken, 40, 29_000), end), 409);
  assert.equal(await store.zCard(dayBoard(2).board), 1);
  assert.equal((await loadProfile(store, alice.userId)).bestEver, 10);
});

void test('unknown tokens are 409, someone else\'s token is 403', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:00:30Z');
  await rejects(finishRun(store, alice, hub(end), finishBody('r_nope', 1, 5000), end), 409);
  await rejects(finishRun(store, alice, hub(end), finishBody('garbage', 1, 5000), end), 409);
  const s = await startRun(store, alice, hub(start), false, start);
  await rejects(finishRun(store, bob, hub(end), finishBody(s.runToken, 1, 5000), end), 403);
  // Bob's attempt did not burn Alice's token.
  assert.equal((await finishRun(store, alice, hub(end), finishBody(s.runToken, 1, 5000), end)).ranked, true);
});

void test('a token issued on day N and finished after midnight scores on day N', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T23:59:30Z'); // day 2
  const end = at('2026-12-08T00:00:40Z'); // day 3
  const s = await startRun(store, alice, hub(start), false, start);
  const res = await finishRun(store, alice, hub(end), finishBody(s.runToken, 12, 65_000), end);
  assert.equal(res.ranked, true);
  assert.equal(res.rank, 1);
  assert.deepEqual(res.bestToday, { score: 12, timeMs: 65_000, goal: 0 });
  assert.equal(await rankOf(store, dayBoard(2), alice.userId), 1);
  assert.equal(await store.zCard(dayBoard(3).board), 0);
  // It counted for day 2's streak; the hub's tries are now day 3's.
  assert.equal(res.streak, 1);
  assert.equal(res.triesLeft, 3);
  assert.equal((await loadProfile(store, alice.userId)).lastDay, 2);
});

void test('sanity: too many gems for the time, an empty track, or a run longer than real time', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:01:00Z');
  const s1 = await startRun(store, alice, hub(start), false, start);
  await rejects(finishRun(store, alice, hub(end), finishBody(s1.runToken, 26, 10_000), end), 422);
  const s2 = await startRun(store, alice, hub(start), false, start);
  await rejects(finishRun(store, alice, hub(end), finishBody(s2.runToken, 3, 10_000, { track: '' }), end), 422);
  const s3 = await startRun(store, alice, hub(start), false, start);
  await rejects(finishRun(store, alice, hub(end), finishBody(s3.runToken, 3, 120_000), end), 422);
  assert.equal(await store.zCard(dayBoard(2).board), 0);
  // Exactly one gem per 0.4 s is allowed.
  const ok = await play(memoryStore(), alice, start, 25, 10_000);
  assert.equal(ok.ranked, true);
});

void test('parseFinish rejects malformed bodies with 400', () => {
  const bad = [
    null,
    {},
    { runToken: 'r_x', score: -1, timeMs: 10, track: 'a' },
    { runToken: 'r_x', score: 1.5, timeMs: 10, track: 'a' },
    { runToken: 'r_x', score: 1, timeMs: 'x', track: 'a' },
    { runToken: 'r_x', score: 1, timeMs: 10, track: 5 },
  ];
  for (const b of bad) assert.throws(() => parseFinish(b), (e: unknown) => e instanceof HttpError && e.status === 400);
  assert.equal(parseFinish({ runToken: 'r_x', score: 1, timeMs: 10, track: 'a', death: 'no' }).death, null);
});

void test('rank, prevRank and percentile after a finish', async () => {
  const store = memoryStore();
  const t = at('2026-12-07T10:00:00Z');
  const carol: Viewer = { userId: 't2_carol', username: 'carol', snoovatarUrl: '' };
  await play(store, bob, t, 10, 20_000);
  await play(store, carol, t, 8, 20_000);
  const a1 = await play(store, alice, t, 5, 20_000);
  assert.deepEqual([a1.rank, a1.prevRank, a1.percentile], [3, null, 0]);
  const a2 = await play(store, alice, t, 9, 20_000);
  assert.deepEqual([a2.rank, a2.prevRank, a2.percentile], [2, 3, 50]);
  const a3 = await play(store, alice, t, 4, 20_000); // worse run keeps the best
  assert.deepEqual([a3.rank, a3.prevRank, a3.score], [2, 2, 4]);
  assert.deepEqual(a3.bestToday, { score: 9, timeMs: 20_000, goal: 0 });
});

void test('newUnlocks: duke at a best of 25, ember at a 3-day streak, each reported once', async () => {
  const store = memoryStore();
  const d1 = await play(store, alice, at('2026-12-06T10:00:00Z'), 25, 30_000);
  assert.deepEqual(d1.newUnlocks, ['duke']);
  const d2 = await play(store, alice, at('2026-12-07T10:00:00Z'), 30, 30_000);
  assert.deepEqual(d2.newUnlocks, []);
  assert.equal(d2.streak, 2);
  const d3 = await play(store, alice, at('2026-12-08T10:00:00Z'), 2, 30_000);
  assert.deepEqual(d3.newUnlocks, ['ember']);
  assert.equal(d3.streak, 3);
  const p = await loadProfile(store, alice.userId);
  assert.deepEqual([p.bestEver, p.longestStreak], [30, 3]);
});

void test('finish ignores a locked character and uses the profile pick', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:00:30Z');
  const s = await startRun(store, alice, hub(start), false, start);
  await finishRun(store, alice, hub(end), finishBody(s.runToken, 3, 20_000, { character: 'duke' }), end);
  const init = await initData(store, alice, hub(end), null, end);
  assert.equal(init.top3[0]?.character, 'leapkin');
});

void test("today's board ranks the day's stat, then gems; all-time ranks gems", async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  await play(store, alice, now, 30, 60_000, 2);
  await play(store, bob, now, 12, 30_000, 5);
  const today = await leaderboardView(store, alice, hub(now), 'today');
  assert.deepEqual(today.top.map((e) => [e.username, e.goal, e.score]), [['bob', 5, 12], ['alice', 2, 30]]);
  const all = await leaderboardView(store, alice, hub(now), 'all');
  assert.deepEqual(all.top.map((e) => [e.username, e.score, e.goal]), [['alice', 30, undefined], ['bob', 12, undefined]]);
});

void test("the day's stat can't beat the run's gems", async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const f = await play(store, alice, now, 4, 30_000, 50);
  assert.equal(f.goal, twistForDay(2).goal.unit === 'count' ? 4 : 300);
});

void test('the first finished run of a live day earns its sticker; practice counts, past days do not', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const p = await startRun(store, alice, hub(now), true, now);
  const first = await finishRun(store, alice, hub(now), finishBody(p.runToken, 3, 9000, { goal: 1 }), now);
  assert.equal(first.newSticker, true);
  const second = await play(store, alice, now, 8, 20_000, 2);
  assert.equal(second.newSticker, false);
  const init = await initData(store, alice, hub(now), null, now);
  assert.deepEqual(init.stickers, [{ day: 2, gems: 8, goal: 2 }]);
  // A practice run on yesterday's post adds nothing.
  const old = await finishRun(store, alice, hub(now), finishBody('p_1_abc', 5, 9000), now);
  assert.equal(old.newSticker, false);
  assert.equal((await initData(store, anon, hub(now), null, now)).stickers.length, 0);
});

// ------------------------------------------------------------------ drift

void test('config carries the mode: hop by default, drift when asked, ranked or practice', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  assert.equal((await startRun(store, alice, hub(now), false, now)).config.mode, 'hop');
  const d = await startRun(store, alice, hub(now), false, now, 'drift');
  assert.equal(d.config.mode, 'drift');
  assert.equal(d.config.day, 2);
  assert.equal(d.config.seed, seedForDay(2));
  assert.equal((await startRun(store, alice, hub(now), true, now, 'drift')).config.mode, 'drift');
  assert.equal((await startRun(store, anon, hub(now), false, now, 'drift')).config.mode, 'drift');
});

void test('drift has its own 3 ranked tries a day, counted apart from hop', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  for (let i = 0; i < 3; i++) await startRun(store, alice, hub(now), false, now);
  assert.equal((await startRun(store, alice, hub(now), false, now)).ranked, false);
  const d = [];
  for (let i = 0; i < 3; i++) d.push(await startRun(store, alice, hub(now), false, now, 'drift'));
  assert.deepEqual(d.map((t) => [t.ranked, t.triesLeft]), [[true, 2], [true, 1], [true, 0]]);
  const fourth = await startRun(store, alice, hub(now), false, now, 'drift');
  assert.deepEqual([fourth.ranked, fourth.reason, fourth.triesLeft], [false, 'no_tries', 0]);
  // Bob's hop tries don't touch his drift tries, and practice uses none.
  await startRun(store, bob, hub(now), false, now);
  await startRun(store, bob, hub(now), true, now, 'drift');
  const init = await initData(store, bob, hub(now), null, now);
  assert.deepEqual([init.triesLeft, init.drift.triesLeft], [2, 3]);
});

void test('the unlimited-tries account is unlimited in drift too', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const dev: Viewer = { userId: 't2_dev', username: 'codexcorner', snoovatarUrl: '' };
  for (let i = 0; i < 5; i++) {
    const s = await startRun(store, dev, hub(now), false, now, 'drift');
    assert.deepEqual([s.ranked, s.triesLeft], [true, UNLIMITED_TRIES]);
  }
  assert.equal((await initData(store, dev, hub(now), null, now)).drift.triesLeft, UNLIMITED_TRIES);
});

void test('practice tokens carry their mode: p_<day>_ is hop, pd_<day>_ is drift', async () => {
  assert.deepEqual(parsePracticeToken(practiceToken('hop', 4)), { mode: 'hop', day: 4 });
  assert.deepEqual(parsePracticeToken(practiceToken('drift', 4)), { mode: 'drift', day: 4 });
  assert.match(practiceToken('hop', 4), /^p_4_[a-f0-9]+$/);
  assert.deepEqual(parsePracticeToken('p_1_abc'), { mode: 'hop', day: 1 });
  assert.equal(parsePracticeToken('r_abc'), null);
  assert.equal(parsePracticeToken('px_1_abc'), null);

  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const p = await startRun(store, alice, hub(now), true, now, 'drift');
  assert.deepEqual(parsePracticeToken(p.runToken), { mode: 'drift', day: 2 });
  const res = await finishRun(store, alice, hub(now), finishBody(p.runToken, 20, 90_000, { goal: 5 }), now);
  assert.deepEqual([res.mode, res.ranked, res.goal, res.newSticker, res.triesLeft], ['drift', false, 0, false, 3]);
  // Drift practice earns no sticker and touches no board.
  assert.deepEqual((await initData(store, alice, hub(now), null, now)).stickers, []);
  assert.equal(await store.zCard(driftDayBoard(2).board), 0);
  const hop = await finishRun(store, alice, hub(now), finishBody('p_2_abc', 3, 9000), now);
  assert.equal(hop.mode, 'hop');
});

void test('a ranked drift run ranks on the drift boards only, keeps the streak, not bestEver', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const f = await drift(store, alice, now, 34, 161_000);
  assert.deepEqual([f.mode, f.ranked, f.rank, f.prevRank, f.percentile], ['drift', true, 1, null, 100]);
  assert.deepEqual([f.goal, f.newSticker, f.triesLeft, f.streak], [0, false, 2, 1]);
  assert.deepEqual(f.bestToday, { score: 34, timeMs: 161_000 });
  assert.equal(await rankOf(store, driftAllTimeBoard(), alice.userId), 1);
  assert.equal(await store.zCard(dayBoard(2).board), 0);
  const p = await loadProfile(store, alice.userId);
  assert.deepEqual([p.bestEver, p.streak, p.lastDay], [0, 1, 2]);
  // No ghost, stamp, recent or sticker keys for drift.
  assert.deepEqual(store.keys().filter((k) => /^(ghost|stamps|stampn|recent|stickers):/.test(k)), []);
  const init = await initData(store, alice, hub(now), null, now);
  assert.equal(init.stickers.length, 0);
  assert.equal(init.bestToday, null);
});

void test('drift boards: more bugs first, then the longer run; init has the drift block', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const carol: Viewer = { userId: 't2_carol', username: 'carol', snoovatarUrl: '' };
  await drift(store, alice, now, 30, 120_000);
  await drift(store, bob, now, 30, 180_000);
  await drift(store, carol, now, 31, 60_000);
  const today = await leaderboardView(store, alice, hub(now), 'today', 'drift');
  assert.deepEqual(today.top.map((e) => [e.username, e.score, e.timeMs, e.goal]), [
    ['carol', 31, 60_000, undefined],
    ['bob', 30, 180_000, undefined],
    ['alice', 30, 120_000, undefined],
  ]);
  assert.deepEqual([today.me?.rank, today.total], [3, 3]);
  const all = await leaderboardView(store, alice, hub(now), 'all', 'drift');
  assert.deepEqual(all.top.map((e) => [e.username, e.day]), [['carol', 2], ['bob', 2], ['alice', 2]]);
  // The hop boards are untouched.
  assert.equal((await leaderboardView(store, alice, hub(now), 'today')).total, 0);

  const init = await initData(store, alice, hub(now), null, now);
  assert.deepEqual(init.drift.bestToday, { score: 30, timeMs: 120_000 });
  assert.deepEqual(init.drift.top3.map((e) => e.username), ['carol', 'bob', 'alice']);
  assert.equal(init.drift.triesLeft, 2);
  assert.deepEqual(init.top3, []);
  const loggedOut = await initData(store, anon, hub(now), null, now);
  assert.deepEqual([loggedOut.drift.triesLeft, loggedOut.drift.bestToday, loggedOut.drift.top3.length], [0, null, 3]);
});

void test('drift sanity: empty track, over 3:05, more than a bug per 50 ms, longer than real time', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:05:00Z');
  const tryRun = async (kills: number, timeMs: number, extra: Record<string, unknown> = {}) => {
    const s = await startRun(store, alice, hub(start), false, start, 'drift');
    return finishRun(store, alice, hub(end), finishBody(s.runToken, kills, timeMs, extra), end);
  };
  await rejects(tryRun(5, 60_000, { track: '' }), 422);
  await rejects(tryRun(5, 185_001), 422);
  await rejects(tryRun(201, 10_000), 422);
  // Alice has used her 3 drift tries; Bob claims 60 s after only 30 s.
  const early = at('2026-12-07T10:00:30Z');
  const s = await startRun(store, bob, hub(start), false, start, 'drift');
  assert.equal(s.ranked, true);
  await rejects(finishRun(store, bob, hub(early), finishBody(s.runToken, 5, 60_000), early), 422);
  assert.equal(await store.zCard(driftDayBoard(2).board), 0);
  // The limits themselves pass: 3:05 and one bug per 50 ms (hop's 0.4 s per gem doesn't apply).
  const dev: Viewer = { userId: 't2_dev', username: 'codexcorner', snoovatarUrl: '' };
  const ok = await drift(memoryStore(), dev, start, 3700, 185_000);
  assert.deepEqual([ok.ranked, ok.score], [true, 3700]);
});

void test('an old ranked token without a mode finishes as hop', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:00:30Z');
  await store.hSet('run:r_old', { u: alice.userId ?? '', day: '2', at: String(start.getTime()) });
  const f = await finishRun(store, alice, hub(end), finishBody('r_old', 4, 20_000), end);
  assert.deepEqual([f.mode, f.ranked, f.rank], ['hop', true, 1]);
  assert.equal(await store.zCard(driftDayBoard(2).board), 0);
  assert.equal(await store.zCard(brawlDayBoard(2).board), 0);
});

// ------------------------------------------------------------------ brawl

/** One ranked brawl run: `kills` stickies in `timeMs`. */
const brawl = (store: Store, v: Viewer, start: Date, kills: number, timeMs: number) =>
  play(store, v, start, kills, timeMs, 0, 'brawl');

void test('the three modes: isRunMode, isTimed and parseMode', () => {
  assert.deepEqual(['hop', 'drift', 'brawl', 'race', '', null, undefined].map(isRunMode), [true, true, true, false, false, false, false]);
  assert.deepEqual([isTimed('hop'), isTimed('drift'), isTimed('brawl')], [false, true, true]);
  assert.deepEqual(['brawl', 'drift', 'hop', 'BRAWL', undefined, 7].map(parseMode), ['brawl', 'drift', 'hop', 'hop', 'hop', 'hop']);
});

void test('a brawl start carries the mode, ranked or practice', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const b = await startRun(store, alice, hub(now), false, now, 'brawl');
  assert.deepEqual([b.config.mode, b.ranked, b.triesLeft, b.config.day, b.config.seed], ['brawl', true, 2, 2, seedForDay(2)]);
  assert.match(b.runToken, /^r_[a-f0-9]+$/);
  const p = await startRun(store, alice, hub(now), true, now, 'brawl');
  assert.deepEqual([p.config.mode, p.ranked, p.triesLeft, p.reason], ['brawl', false, 2, undefined]);
  assert.match(p.runToken, /^pb_2_[a-f0-9]+$/);
  const a = await startRun(store, anon, hub(now), false, now, 'brawl');
  assert.deepEqual([a.config.mode, a.ranked, a.reason], ['brawl', false, 'login']);
});

void test('brawl has its own 3 ranked tries a day, counted apart from hop and drift', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  for (let i = 0; i < 4; i++) await startRun(store, alice, hub(now), false, now);
  for (let i = 0; i < 4; i++) await startRun(store, alice, hub(now), false, now, 'drift');
  const b = [];
  for (let i = 0; i < 3; i++) b.push(await startRun(store, alice, hub(now), false, now, 'brawl'));
  assert.deepEqual(b.map((t) => [t.ranked, t.triesLeft]), [[true, 2], [true, 1], [true, 0]]);
  const fourth = await startRun(store, alice, hub(now), false, now, 'brawl');
  assert.deepEqual([fourth.ranked, fourth.reason, fourth.triesLeft], [false, 'no_tries', 0]);
  assert.deepEqual(
    store.keys().filter((k) => k.startsWith('tries:')).sort(),
    ['tries:2:t2_alice', 'tries:brawl:2:t2_alice', 'tries:drift:2:t2_alice']
  );
  // Bob's brawl try leaves his hop and drift tries alone, and practice uses none.
  await startRun(store, bob, hub(now), false, now, 'brawl');
  await startRun(store, bob, hub(now), true, now, 'brawl');
  const init = await initData(store, bob, hub(now), null, now);
  assert.deepEqual([init.triesLeft, init.drift.triesLeft, init.brawl.triesLeft], [3, 3, 2]);
  const dev: Viewer = { userId: 't2_dev', username: 'codexcorner', snoovatarUrl: '' };
  assert.equal((await startRun(store, dev, hub(now), false, now, 'brawl')).triesLeft, UNLIMITED_TRIES);
  assert.equal((await initData(store, dev, hub(now), null, now)).brawl.triesLeft, UNLIMITED_TRIES);
});

void test('practice tokens: pb_<day>_ is brawl, and the older prefixes still parse', async () => {
  assert.deepEqual(parsePracticeToken(practiceToken('brawl', 4)), { mode: 'brawl', day: 4 });
  assert.match(practiceToken('brawl', 4), /^pb_4_[a-f0-9]+$/);
  assert.match(practiceToken('drift', 4), /^pd_4_[a-f0-9]+$/);
  assert.deepEqual(parsePracticeToken('pb_1_abc'), { mode: 'brawl', day: 1 });
  assert.deepEqual(parsePracticeToken('pd_1_abc'), { mode: 'drift', day: 1 });
  assert.deepEqual(parsePracticeToken('p_1_abc'), { mode: 'hop', day: 1 });
  for (const bad of ['pdb_1_abc', 'pbd_1_abc', 'pbb_1_abc', 'b_1_abc', 'pb_x_abc']) assert.equal(parsePracticeToken(bad), null);

  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const p = await startRun(store, alice, hub(now), true, now, 'brawl');
  assert.deepEqual(parsePracticeToken(p.runToken), { mode: 'brawl', day: 2 });
  const res = await finishRun(store, alice, hub(now), finishBody(p.runToken, 20, 90_000, { goal: 5 }), now);
  assert.deepEqual([res.mode, res.ranked, res.rank, res.goal, res.newSticker, res.triesLeft], ['brawl', false, null, 0, false, 3]);
  // Brawl practice earns no sticker and touches no board.
  assert.deepEqual((await initData(store, alice, hub(now), null, now)).stickers, []);
  assert.deepEqual(store.keys().filter((k) => k.startsWith('lb')), []);
});

void test('a ranked brawl run ranks on the brawl boards only, keeps the streak, not bestEver', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const f = await brawl(store, alice, now, 34, 161_000);
  assert.deepEqual([f.mode, f.ranked, f.rank, f.prevRank, f.percentile], ['brawl', true, 1, null, 100]);
  assert.deepEqual([f.goal, f.newSticker, f.triesLeft, f.streak], [0, false, 2, 1]);
  assert.deepEqual(f.bestToday, { score: 34, timeMs: 161_000 });
  assert.equal(await rankOf(store, brawlDayBoard(2), alice.userId), 1);
  assert.equal(await rankOf(store, brawlAllTimeBoard(), alice.userId), 1);
  assert.deepEqual(
    store.keys().filter((k) => k.startsWith('lb')).sort(),
    ['lb:brawl:all', 'lb:brawl:day:2', 'lbm:brawl:all', 'lbm:brawl:day:2']
  );
  const p = await loadProfile(store, alice.userId);
  assert.deepEqual([p.bestEver, p.streak, p.lastDay], [0, 1, 2]);
  // No ghost, stamp, recent or sticker keys for brawl.
  assert.deepEqual(store.keys().filter((k) => /^(ghost|stamps|stampn|recent|stickers):/.test(k)), []);
  const init = await initData(store, alice, hub(now), null, now);
  assert.deepEqual(init.brawl.bestToday, { score: 34, timeMs: 161_000 });
  assert.deepEqual([init.bestToday, init.drift.bestToday, init.stickers.length], [null, null, 0]);
  // A worse run keeps the best; a better one moves it.
  const worse = await brawl(store, alice, now, 20, 170_000);
  assert.deepEqual([worse.score, worse.rank, worse.prevRank, worse.bestToday], [20, 1, 1, { score: 34, timeMs: 161_000 }]);
  const longer = await brawl(store, alice, now, 34, 180_000);
  assert.deepEqual([longer.bestToday, longer.triesLeft], [{ score: 34, timeMs: 180_000 }, 0]);
});

void test('brawl boards: more stickies first, then the longer run; drift boards stay their own', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  const carol: Viewer = { userId: 't2_carol', username: 'carol', snoovatarUrl: '' };
  await brawl(store, alice, now, 30, 120_000);
  await brawl(store, bob, now, 30, 180_000);
  await brawl(store, carol, now, 31, 60_000);
  await drift(store, alice, now, 500, 100_000);
  const today = await leaderboardView(store, alice, hub(now), 'today', 'brawl');
  assert.deepEqual(today.top.map((e) => [e.username, e.score, e.timeMs, e.goal]), [
    ['carol', 31, 60_000, undefined],
    ['bob', 30, 180_000, undefined],
    ['alice', 30, 120_000, undefined],
  ]);
  assert.deepEqual([today.me?.rank, today.total], [3, 3]);
  const all = await leaderboardView(store, alice, hub(now), 'all', 'brawl');
  assert.deepEqual(all.top.map((e) => [e.username, e.day]), [['carol', 2], ['bob', 2], ['alice', 2]]);
  // Hop's boards are untouched and drift's hold only the drift run.
  assert.equal((await leaderboardView(store, alice, hub(now), 'today')).total, 0);
  const driftToday = await leaderboardView(store, alice, hub(now), 'today', 'drift');
  assert.deepEqual(driftToday.top.map((e) => [e.username, e.score]), [['alice', 500]]);

  const init = await initData(store, alice, hub(now), null, now);
  assert.deepEqual(init.brawl.bestToday, { score: 30, timeMs: 120_000 });
  assert.deepEqual(init.brawl.top3.map((e) => e.username), ['carol', 'bob', 'alice']);
  assert.deepEqual([init.brawl.triesLeft, init.drift.triesLeft, init.triesLeft], [2, 2, 3]);
  assert.deepEqual(init.drift.bestToday, { score: 500, timeMs: 100_000 });
  const loggedOut = await initData(store, anon, hub(now), null, now);
  assert.deepEqual([loggedOut.brawl.triesLeft, loggedOut.brawl.bestToday, loggedOut.brawl.top3.length], [0, null, 3]);
});

void test('a ranked brawl run with no track (the game sends none) still lands on both boards', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:03:00Z');
  const s = await startRun(store, alice, hub(start), false, start, 'brawl');
  assert.equal(s.ranked, true);
  // Exactly what brawl emits: `track: ''`, `goal: 0`.
  const body = parseFinish({ runToken: s.runToken, score: 64, timeMs: 151_000, goal: 0, track: '', death: [12, -30], character: 'leapkin' });
  const f = await finishRun(store, alice, hub(end), body, end);
  assert.deepEqual([f.mode, f.ranked, f.rank, f.score], ['brawl', true, 1, 64]);
  const today = await leaderboardView(store, alice, hub(end), 'today', 'brawl');
  assert.deepEqual(today.top.map((e) => [e.username, e.score, e.timeMs]), [['alice', 64, 151_000]]);
  const all = await leaderboardView(store, alice, hub(end), 'all', 'brawl');
  assert.deepEqual(all.top.map((e) => [e.username, e.score]), [['alice', 64]]);
  assert.deepEqual((await initData(store, alice, hub(end), null, end)).brawl.top3.map((e) => e.username), ['alice']);
  // Hop and drift still need their track.
  for (const mode of ['hop', 'drift'] as const) {
    const r = await startRun(store, alice, hub(start), false, start, mode);
    await rejects(finishRun(store, alice, hub(end), finishBody(r.runToken, 3, 60_000, { track: '' }), end), 422);
  }
});

void test('brawl sanity: over 3:05, more than a sticky per 50 ms, longer than real time', async () => {
  const store = memoryStore();
  const start = at('2026-12-07T10:00:00Z');
  const end = at('2026-12-07T10:05:00Z');
  const tryRun = async (kills: number, timeMs: number, extra: Record<string, unknown> = {}) => {
    const s = await startRun(store, alice, hub(start), false, start, 'brawl');
    return finishRun(store, alice, hub(end), finishBody(s.runToken, kills, timeMs, extra), end);
  };
  await rejects(tryRun(5, 185_001), 422);
  await rejects(tryRun(201, 10_000), 422);
  const early = at('2026-12-07T10:00:30Z');
  const s = await startRun(store, bob, hub(start), false, start, 'brawl');
  assert.equal(s.ranked, true);
  await rejects(finishRun(store, bob, hub(early), finishBody(s.runToken, 5, 60_000), early), 422);
  // A rejected finish still burned the token.
  await rejects(finishRun(store, bob, hub(end), finishBody(s.runToken, 5, 20_000), end), 409);
  assert.equal(await store.zCard(brawlDayBoard(2).board), 0);
  // The limits themselves pass: 3:05 and one sticky per 50 ms (hop's 0.4 s per gem doesn't apply).
  const dev: Viewer = { userId: 't2_dev', username: 'codexcorner', snoovatarUrl: '' };
  const ok = await brawl(memoryStore(), dev, start, 3700, 185_000);
  assert.deepEqual([ok.mode, ok.ranked, ok.score], ['brawl', true, 3700]);
});

// ------------------------------------------------------- per-mode characters

void test('each mode opens its own character on a ranked run: kami (hop), turbo (drift), inky (brawl)', async () => {
  const store = memoryStore();
  const dev: Viewer = { userId: 't2_dev', username: 'codexcorner', snoovatarUrl: '' };
  const now = at('2026-12-07T10:00:00Z');
  const base = ['leapkin', 'puff', 'volt', 'mochi'];
  // Just short of each bar: nothing opens.
  assert.deepEqual((await drift(store, dev, now, 149, 170_000)).newUnlocks, []);
  assert.deepEqual((await brawl(store, dev, now, 39, 170_000)).newUnlocks, []);
  assert.deepEqual((await initData(store, dev, hub(now), null, now)).profile.unlocked, base);
  assert.equal(await setCharacter(store, 't2_dev', 'turbo'), null);

  const d = await drift(store, dev, now, 150, 175_000);
  assert.deepEqual(d.newUnlocks, ['turbo']);
  const b = await brawl(store, dev, now, 40, 175_000);
  assert.deepEqual(b.newUnlocks, ['inky']);
  // Only once, and a worse run later takes nothing away.
  assert.deepEqual((await brawl(store, dev, now, 12, 60_000)).newUnlocks, []);
  assert.deepEqual((await initData(store, dev, hub(now), null, now)).profile.unlocked, [...base, 'turbo', 'inky']);
  assert.equal((await setCharacter(store, 't2_dev', 'inky'))?.character, 'inky');
  assert.equal((await loadProfile(store, 't2_dev')).character, 'inky');
  // The pick rides on the next run's board row.
  const s = await startRun(store, dev, hub(now), false, now, 'brawl');
  assert.equal(s.config.character, 'inky');
  const end = new Date(now.getTime() + 61_000);
  const body = parseFinish({ runToken: s.runToken, score: 41, timeMs: 60_000, goal: 0, track: '', death: [0, 0], character: 'inky' });
  await finishRun(store, dev, hub(end), body, end);
  assert.equal((await leaderboardView(store, dev, hub(end), 'today', 'brawl')).top[0]?.character, 'inky');

  // Hop: 35 gems opens Kami (25 opened Duke on the way).
  const h = await play(store, dev, now, 35, 60_000);
  assert.deepEqual(h.newUnlocks, ['duke', 'kami']);
  // No new keys on the user: the timed bests come from the all-time boards.
  assert.deepEqual(Object.keys(await store.hGetAll('user:t2_dev')).sort(), ['bestEver', 'character', 'lastDay', 'longestStreak', 'streak']);
});

void test('practice runs never open a character', async () => {
  const store = memoryStore();
  const now = at('2026-12-07T10:00:00Z');
  for (const [mode, score] of [['drift', 400], ['brawl', 90], ['hop', 60]] as const) {
    const p = await startRun(store, alice, hub(now), true, now, mode);
    const f = await finishRun(store, alice, hub(now), finishBody(p.runToken, score, 170_000), now);
    assert.deepEqual([f.ranked, f.newUnlocks], [false, []]);
  }
  assert.deepEqual((await initData(store, alice, hub(now), null, now)).profile.unlocked, ['leapkin', 'puff', 'volt', 'mochi']);
});
