import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_STREAK, applyRankedRun, currentStreak, type StreakState } from './streak.ts';

const runOn = (days: number[]): StreakState => days.reduce(applyRankedRun, EMPTY_STREAK);

void test('runs on days 1, 2, 3 -> streak 3', () => {
  assert.deepEqual(runOn([1, 2, 3]), { streak: 3, longestStreak: 3, lastDay: 3 });
});

void test('runs on days 1 and 3 -> streak 1', () => {
  assert.equal(runOn([1, 3]).streak, 1);
});

void test('several runs on one day count once', () => {
  assert.equal(runOn([1, 1, 2, 2, 2]).streak, 2);
});

void test('longest streak is kept after a break', () => {
  const s = runOn([1, 2, 3, 5]);
  assert.deepEqual([s.streak, s.longestStreak], [1, 3]);
  assert.deepEqual([runOn([1, 2, 3, 5, 6, 7, 8]).longestStreak], [4]);
});

void test('a late finish for an older day changes nothing', () => {
  assert.deepEqual(applyRankedRun(runOn([4, 5]), 4), runOn([4, 5]));
});

void test('current streak survives until a whole day is missed', () => {
  const s = runOn([1, 2]);
  assert.equal(currentStreak(s, 2), 2);
  assert.equal(currentStreak(s, 3), 2);
  assert.equal(currentStreak(s, 4), 0);
  assert.equal(currentStreak(EMPTY_STREAK, 1), 0);
});
