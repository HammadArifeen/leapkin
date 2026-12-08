import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, isCharacterId, unlockedFor } from './characters.ts';

void test('roster: 9 characters, 4 open from the start', () => {
  assert.deepEqual(
    CHARACTERS.map((c) => c.id),
    ['leapkin', 'puff', 'volt', 'mochi', 'duke', 'ember', 'kami', 'turbo', 'inky']
  );
  assert.equal(CHARACTERS.find((c) => c.id === 'kami')?.unlock, '35 gems in one hop');
  assert.equal(CHARACTERS.find((c) => c.id === 'turbo')?.unlock, '150 bugs in one drift');
  assert.equal(CHARACTERS.find((c) => c.id === 'inky')?.unlock, '40 stickies in one brawl');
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

void test('one character is earned in each mode: kami (hop), turbo (drift), inky (brawl)', () => {
  assert.ok(!unlockedFor(34, 0).includes('kami'));
  assert.deepEqual(unlockedFor(35, 0), ['leapkin', 'puff', 'volt', 'mochi', 'duke', 'kami']);
  assert.ok(!unlockedFor(0, 0, 149, 0).includes('turbo'));
  assert.deepEqual(unlockedFor(0, 0, 150, 0), ['leapkin', 'puff', 'volt', 'mochi', 'turbo']);
  assert.ok(!unlockedFor(0, 0, 0, 39).includes('inky'));
  assert.deepEqual(unlockedFor(0, 0, 0, 40), ['leapkin', 'puff', 'volt', 'mochi', 'inky']);
  // A mode's best never opens another mode's character.
  assert.deepEqual(unlockedFor(0, 0, 149, 0), ['leapkin', 'puff', 'volt', 'mochi']);
  assert.deepEqual(unlockedFor(24, 2, 40, 39), ['leapkin', 'puff', 'volt', 'mochi']);
  assert.equal(unlockedFor(35, 3, 150, 40).length, 9);
});

void test('isCharacterId', () => {
  assert.ok(isCharacterId('inky'));
  assert.ok(isCharacterId('volt'));
  assert.ok(!isCharacterId('snoo'));
  assert.ok(!isCharacterId(3));
});
