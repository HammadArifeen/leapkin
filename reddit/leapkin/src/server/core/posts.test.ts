import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveCount, markLive } from './live.ts';
import {
  ensureDailyPost,
  forgetDailyPost,
  getPostRecord,
  recordHubPost,
  resolvePostDay,
  todayPostUrl,
} from './posts.ts';
import { memoryStore } from './store.ts';

void test('postDay: hubs and unknown posts serve today; daily posts serve their own day', () => {
  assert.deepEqual(resolvePostDay(null, 7), { today: 7, postDay: 7, isCurrentDay: true });
  assert.deepEqual(resolvePostDay({ kind: 'hub', day: 2, url: '' }, 7), { today: 7, postDay: 7, isCurrentDay: true });
  assert.deepEqual(resolvePostDay({ kind: 'daily', day: 7, url: '' }, 7), { today: 7, postDay: 7, isCurrentDay: true });
  assert.deepEqual(resolvePostDay({ kind: 'daily', day: 6, url: '' }, 7), { today: 7, postDay: 6, isCurrentDay: false });
});

void test('ensureDailyPost creates one post per day, even when called concurrently', async () => {
  const store = memoryStore();
  let made = 0;
  const create = async () => {
    made++;
    await new Promise((r) => setTimeout(r, 5));
    return { id: `t3_d${made}`, url: `https://reddit.com/d${made}` };
  };
  const first = await ensureDailyPost(store, 4, create);
  assert.deepEqual(first, { postId: 't3_d1', created: true });
  assert.deepEqual(await ensureDailyPost(store, 4, create), { postId: 't3_d1', created: false });
  assert.equal(made, 1);
  assert.deepEqual(await getPostRecord(store, 't3_d1'), { kind: 'daily', day: 4, url: 'https://reddit.com/d1' });

  // Concurrent: one creates, the other either sees the post or errors; never two posts.
  const results = await Promise.allSettled([ensureDailyPost(store, 5, create), ensureDailyPost(store, 5, create)]);
  assert.equal(made, 2);
  assert.equal(results.filter((r) => r.status === 'fulfilled' && r.value.created).length, 1);
});

void test('a failed create can be retried; a forgotten post can be made again', async () => {
  const store = memoryStore();
  await assert.rejects(ensureDailyPost(store, 4, async () => Promise.reject(new Error('boom'))));
  assert.equal((await ensureDailyPost(store, 4, async () => ({ id: 't3_a', url: 'u' }))).created, true);
  await forgetDailyPost(store, 4);
  assert.deepEqual(await ensureDailyPost(store, 4, async () => ({ id: 't3_b', url: 'u2' })), { postId: 't3_b', created: true });
});

void test('todayPostUrl prefers today\'s daily post, then the hub', async () => {
  const store = memoryStore();
  assert.equal(await todayPostUrl(store, 4), null);
  await recordHubPost(store, { id: 't3_hub', url: 'https://reddit.com/hub' }, 1);
  assert.equal(await todayPostUrl(store, 4), 'https://reddit.com/hub');
  assert.equal((await getPostRecord(store, 't3_hub'))?.kind, 'hub');
  await ensureDailyPost(store, 4, async () => ({ id: 't3_d4', url: 'https://reddit.com/d4' }));
  assert.equal(await todayPostUrl(store, 4), 'https://reddit.com/d4');
  assert.equal(await todayPostUrl(store, 5), 'https://reddit.com/hub');
});

void test('live count: users seen in the last 10 s', async () => {
  const store = memoryStore();
  assert.equal(await markLive(store, 3, 'a', 1_000_000), 1);
  assert.equal(await markLive(store, 3, 'b', 1_004_000), 2);
  assert.equal(await markLive(store, 3, 'a', 1_005_000), 2); // same user, refreshed
  assert.equal(await liveCount(store, 3, 1_012_000), 2);
  assert.equal(await liveCount(store, 3, 1_014_500), 1);
  assert.equal(await liveCount(store, 4, 1_014_500), 0);
});
