import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_STAMPS, addStamp, getStamps, pickGhosts, saveGhost, touchRecent } from './ghosts.ts';
import { dayBoard, packScore, submitToBoard } from './leaderboard.ts';
import { memoryStore, type Store } from './store.ts';

/** Records a best run for `id` on `day` the way finishRun does. */
const run = async (store: Store, day: number, id: string, score: number, at: number) => {
  const meta = { name: id, character: 'volt' as const, snoovatarUrl: '', day };
  if (await submitToBoard(store, dayBoard(day), id, packScore(score, 30_000), meta)) {
    await saveGhost(store, day, id, { name: id, character: 'volt', track: `T${id}`, score, timeMs: 30_000 });
  }
  await touchRecent(store, day, id, at);
};

const tags = (g: { name: string; tag: string }[]) => g.map((x) => `${x.name}:${x.tag}`);

void test('top + rival + 2 recent, never me, max 4', async () => {
  const store = memoryStore();
  // Day 5 board (best first): a 50, b 40, me 30, c 20, d 10, e 5
  await run(store, 5, 'a', 50, 1);
  await run(store, 5, 'b', 40, 2);
  await run(store, 5, 'me', 30, 3);
  await run(store, 5, 'c', 20, 4);
  await run(store, 5, 'd', 10, 5);
  await run(store, 5, 'e', 5, 6);
  const g = await pickGhosts(store, 5, 'me');
  assert.deepEqual(tags(g), ['a:TOP', 'b:RIVAL', 'e:RECENT', 'd:RECENT']);
  assert.equal(g[0]?.track, 'Ta');
  assert.equal(g[0]?.score, 50);
  assert.equal(g[0]?.character, 'volt');
});

void test('de-duplicated: the top run is also my rival and the most recent', async () => {
  const store = memoryStore();
  await run(store, 5, 'b', 5, 1);
  await run(store, 5, 'me', 10, 2);
  await run(store, 5, 'a', 30, 3);
  // Best first: a, me, b. a is top, just above me, and the most recent.
  const g = await pickGhosts(store, 5, 'me');
  assert.deepEqual(tags(g), ['a:TOP', 'b:RECENT']);
  assert.equal(new Set(g.map((x) => x.name)).size, g.length);
});

void test('no best yet: rival is last place; logged out works too', async () => {
  const store = memoryStore();
  await run(store, 5, 'a', 30, 1);
  await run(store, 5, 'b', 20, 2);
  await run(store, 5, 'c', 10, 3);
  assert.deepEqual(tags(await pickGhosts(store, 5, 'newbie')), ['a:TOP', 'c:RIVAL', 'b:RECENT']);
  assert.deepEqual(tags(await pickGhosts(store, 5, null)), ['a:TOP', 'c:RIVAL', 'b:RECENT']);
});

void test('fewer than 4 runs today -> fill with best runs of days N-1..N-3 tagged #day', async () => {
  const store = memoryStore();
  await run(store, 9, 'today1', 5, 1);
  await run(store, 8, 'today1', 50, 1); // same player on a past day: not twice
  await run(store, 8, 'y1', 40, 1);
  await run(store, 8, 'y2', 30, 1);
  await run(store, 7, 'z1', 45, 1);
  await run(store, 6, 'w1', 99, 1);
  await run(store, 5, 'tooOld', 100, 1);
  const g = await pickGhosts(store, 9, 'me');
  assert.deepEqual(tags(g), ['today1:TOP', 'y1:#8', 'y2:#8', 'z1:#7']);

  const empty = memoryStore();
  await run(empty, 2, 'x', 10, 1);
  await run(empty, 5, 'v', 10, 1);
  assert.deepEqual(tags(await pickGhosts(empty, 3, null)), ['x:#2']);
  assert.deepEqual(await pickGhosts(empty, 1, null), []);
});

void test('death stamps: capped at 200 per day, keeping the latest', async () => {
  const store = memoryStore();
  for (let i = 0; i < 250; i++) await addStamp(store, 4, i, -i + 0.4);
  const stamps = await getStamps(store, 4);
  assert.equal(stamps.length, MAX_STAMPS);
  const xs = stamps.map(([x]) => x).sort((a, b) => a - b);
  assert.equal(xs[0], 50);
  assert.equal(xs[199], 249);
  assert.ok(stamps.some(([x, y]) => x === 249 && y === -249));
  assert.deepEqual(await getStamps(store, 3), []);
});
