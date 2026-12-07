import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, isCharacterId, unlockedFor } from './characters.ts';

void test('roster: 6 characters, 4 open from the start', () => {
  assert.deepEqual(
    CHARACTERS.map((c) => c.id),
    ['leapkin', 'puff', 'volt', 'mochi', 'duke', 'ember']
  );
  assert.equal(CHARACTERS.find((c) => c.id === 'duke')?.unlock, 'Best run of 25 gems');
  assert.equal(CHARACTERS.find((c) => c.id === 'ember')?.unlock, '3-day streak');
  assert.deepEqual(unlockedFor(0, 0), ['leapkin', 'puff', 'volt', 'mochi']);
});

void test('duke unlocks at a best of 25 gems, ember at a 3-day streak', () => {
  assert.ok(!unlockedFor(24, 2).includes('duke'));
  assert.ok(unlockedFor(25, 0).includes('duke'));
  assert.ok(!unlockedFor(25, 2).includes('ember'));
  assert.ok(unlockedFor(0, 3).includes('ember'));
  assert.deepEqual(unlockedFor(30, 5), ['leapkin', 'puff', 'volt', 'mochi', 'duke', 'ember']);
});

void test('isCharacterId', () => {
  assert.ok(isCharacterId('volt'));
  assert.ok(!isCharacterId('snoo'));
  assert.ok(!isCharacterId(3));
});
