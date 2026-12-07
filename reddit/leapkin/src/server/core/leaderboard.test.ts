import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  allTimeBoard,
  dayBoard,
  driftDayBoard,
  entryFor,
  packDay,
  packDrift,
  packScore,
  percentileFor,
  rankOf,
  submitToBoard,
  topEntries,
  unpackDay,
  unpackDrift,
  unpackScore,
} from './leaderboard.ts';
import { memoryStore } from './store.ts';
import { leaderboardView } from './views.ts';

const meta = (name: string, day = 2) => ({ name, character: 'puff' as const, snoovatarUrl: '', day });

void test('packed score is gems * 1e7 + (1e7 - 1 - min(timeMs, 1e7 - 1))', () => {
  assert.equal(packScore(3, 1000), 3 * 1e7 + (1e7 - 1 - 1000));
  assert.equal(packScore(0, 5e7), 0);
  assert.deepEqual(unpackScore(packScore(42, 123_456)), { score: 42, timeMs: 123_456 });
  assert.deepEqual(unpackScore(packScore(7, 0)), { score: 7, timeMs: 0 });
});

void test('more gems rank first; equal gems -> lower timeMs first', async () => {
  const store = memoryStore();
  const b = dayBoard(2);
  await submitToBoard(store, b, 'slow10', packScore(10, 90_000), meta('slow10'));
  await submitToBoard(store, b, 'fast10', packScore(10, 40_000), meta('fast10'));
  await submitToBoard(store, b, 'eleven', packScore(11, 300_000), meta('eleven'));
  await submitToBoard(store, b, 'nine', packScore(9, 1_000), meta('nine'));
  const top = await topEntries(store, b, 10);
  assert.deepEqual(top.map((e) => [e.rank, e.username, e.score, e.timeMs]), [
    [1, 'eleven', 11, 300_000],
    [2, 'fast10', 10, 40_000],
    [3, 'slow10', 10, 90_000],
    [4, 'nine', 9, 1_000],
  ]);
  assert.equal(await rankOf(store, b, 'fast10'), 2);
  assert.equal(await rankOf(store, b, 'nobody'), null);
  assert.equal(top[0]?.day, undefined);
});

void test('a board keeps each user\'s best run only', async () => {
  const store = memoryStore();
  const b = dayBoard(2);
  assert.equal(await submitToBoard(store, b, 'u', packScore(5, 9000), meta('u')), true);
  assert.equal(await submitToBoard(store, b, 'u', packScore(4, 1000), meta('u')), false);
  assert.equal(await submitToBoard(store, b, 'u', packScore(5, 9500), meta('u')), false);
  assert.equal(await submitToBoard(store, b, 'u', packScore(5, 8000), meta('u')), true);
  assert.deepEqual((await entryFor(store, b, 'u'))?.timeMs, 8000);
  assert.equal(await store.zCard(b.board), 1);
});

void test('all-time entries carry their day; leaderboard view has top, me and total', async () => {
  const store = memoryStore();
  const all = allTimeBoard();
  for (let i = 0; i < 12; i++) await submitToBoard(store, all, `u${i}`, packScore(i, 1000), meta(`u${i}`, i));
  const pd = { today: 5, postDay: 5, isCurrentDay: true };
  const view = await leaderboardView(store, { userId: 'u0', username: 'u0', snoovatarUrl: '' }, pd, 'all');
  assert.equal(view.top.length, 10);
  assert.equal(view.total, 12);
  assert.deepEqual([view.top[0]?.username, view.top[0]?.day], ['u11', 11]);
  assert.deepEqual([view.me?.rank, view.me?.username, view.me?.day], [12, 'u0', 0]);
  const today = await leaderboardView(store, { userId: null, username: null, snoovatarUrl: '' }, pd, 'today');
  assert.deepEqual(today, { top: [], me: null, total: 0 });
});

void test('percentile: share of other players beaten', () => {
  assert.equal(percentileFor(1, 1), 100);
  assert.equal(percentileFor(1, 5), 100);
  assert.equal(percentileFor(5, 5), 0);
  assert.equal(percentileFor(2, 3), 50);
});

void test('day packing: the stat first, then gems, then shorter time; old scores read as stat 0', () => {
  assert.deepEqual(unpackDay(packDay(4, 12, 30_000)), { goal: 4, score: 12, timeMs: 30_000 });
  assert.ok(packDay(2, 1, 99_000) > packDay(1, 90, 1_000));
  assert.ok(packDay(2, 10, 99_000) > packDay(2, 9, 1_000));
  assert.ok(packDay(2, 10, 1_000) > packDay(2, 10, 2_000));
  assert.deepEqual(unpackDay(packScore(7, 5_000)), { goal: 0, score: 7, timeMs: 5_000 });
});

void test('drift packing: more kills first; equal kills -> the LONGER run first', async () => {
  assert.deepEqual(unpackDrift(packDrift(34, 161_000)), { score: 34, timeMs: 161_000 });
  assert.deepEqual(unpackDrift(packDrift(0, 0)), { score: 0, timeMs: 0 });
  assert.ok(packDrift(11, 1_000) > packDrift(10, 180_000));
  assert.ok(packDrift(10, 180_000) > packDrift(10, 179_999));
  const store = memoryStore();
  const b = driftDayBoard(2);
  await submitToBoard(store, b, 'short10', packDrift(10, 40_000), meta('short10'));
  await submitToBoard(store, b, 'long10', packDrift(10, 180_000), meta('long10'));
  await submitToBoard(store, b, 'eleven', packDrift(11, 30_000), meta('eleven'));
  await submitToBoard(store, b, 'nine', packDrift(9, 180_000), meta('nine'));
  const top = await topEntries(store, b, 10);
  assert.deepEqual(top.map((e) => [e.rank, e.username, e.score, e.timeMs, e.goal]), [
    [1, 'eleven', 11, 30_000, undefined],
    [2, 'long10', 10, 180_000, undefined],
    [3, 'short10', 10, 40_000, undefined],
    [4, 'nine', 9, 180_000, undefined],
  ]);
  // A user's best stays: a shorter run with the same kills doesn't replace it.
  assert.equal(await submitToBoard(store, b, 'long10', packDrift(10, 90_000), meta('long10')), false);
});
