import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brawlShareText, clockText, driftShareText } from './share.ts';

void test('drift share text: bugs squashed and how long the car lasted', () => {
  assert.equal(clockText(161_000), '2:41');
  assert.equal(clockText(9_999), '0:09');
  const base = { username: 'alice', day: 3, streak: 0, asUser: true };
  assert.equal(
    driftShareText({ ...base, kills: 34, timeMs: 161_000 }),
    'I squashed **34 bugs** in Leapkin Drift (2:41) on Leapkin #3. Can you beat it?'
  );
  assert.equal(
    driftShareText({ ...base, kills: 1, timeMs: 180_000, streak: 4, asUser: false }),
    'u/alice squashed **1 bug** in Leapkin Drift (survived all 3:00!) on Leapkin #3. 4-day streak! Can you beat it?'
  );
});

void test('brawl share text: stickies peeled and how long the run lasted', () => {
  const base = { username: 'alice', day: 3, streak: 0, asUser: true };
  assert.equal(
    brawlShareText({ ...base, kills: 34, timeMs: 161_000 }),
    'I peeled **34 stickies** in Leapkin Brawl (2:41) on Leapkin #3. Can you beat it?'
  );
  assert.equal(
    brawlShareText({ ...base, kills: 1, timeMs: 180_000, streak: 4, asUser: false }),
    'u/alice peeled **1 sticky** in Leapkin Brawl (survived all 3:00!) on Leapkin #3. 4-day streak! Can you beat it?'
  );
});
