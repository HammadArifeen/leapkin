import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, DUKE_BEST_GEMS, TURBO_BEST_BUGS } from '../../shared/characters.ts';
import { keys } from './keys.ts';
import { allTimeBoardFor, packDrift, packScore, submitToBoard } from './leaderboard.ts';
import { findPlayerId, parsePlayerName, playerStats } from './player.ts';
import { DEFAULT_STORED_PROFILE, saveProfile } from './profile.ts';
import { awardSticker } from './stickers.ts';
import { memoryStore } from './store.ts';

const meta = (name: string, day = 2) => ({ name, character: 'puff' as const, snoovatarUrl: '', day });

void test('parsePlayerName takes board names only', () => {
  assert.equal(parsePlayerName('hop_scotch-99'), 'hop_scotch-99');
  assert.equal(parsePlayerName('a'), 'a');
  for (const bad of ['', 'a b', 'x'.repeat(41), 'né', 'a/b', '<b>', 7, null, undefined, ['a']]) {
    assert.equal(parsePlayerName(bad), null);
  }
});

void test('findPlayerId finds a name on any all-time board', async () => {
  const store = memoryStore();
  await submitToBoard(store, allTimeBoardFor('hop'), 't2_hop', packScore(12, 30_000), meta('hopper'));
  await submitToBoard(store, allTimeBoardFor('drift'), 't2_drift', packDrift(90, 60_000), meta('drifter'));
  await submitToBoard(store, allTimeBoardFor('brawl'), 't2_brawl', packDrift(20, 50_000), meta('brawler'));
  assert.equal(await findPlayerId(store, 'hopper'), 't2_hop');
  assert.equal(await findPlayerId(store, 'drifter'), 't2_drift');
  assert.equal(await findPlayerId(store, 'brawler', 'brawl'), 't2_brawl');
  assert.equal(await findPlayerId(store, 'hopper', 'drift'), 't2_hop');
  assert.equal(await findPlayerId(store, 'Hopper'), null);
  assert.equal(await findPlayerId(store, 'nobody'), null);
});

void test('playerStats reads the stored bests, streak, stickers and unlocks', async () => {
  const store = memoryStore();
  const id = 't2_ace';
  await submitToBoard(store, allTimeBoardFor('hop'), id, packScore(DUKE_BEST_GEMS, 61_000), meta('ace'));
  await submitToBoard(store, allTimeBoardFor('drift'), id, packDrift(TURBO_BEST_BUGS + 4, 140_000), meta('ace'));
  await saveProfile(store, id, {
    ...DEFAULT_STORED_PROFILE,
    character: 'duke',
    bestEver: DUKE_BEST_GEMS,
    streak: 2,
    longestStreak: 2,
    lastDay: 5,
  });
  await awardSticker(store, id, 4, 9, 3);
  await awardSticker(store, id, 5, DUKE_BEST_GEMS, 6);

  const before = store.keys().length;
  const s = await playerStats(store, 'ace', 6, 'drift');
  assert.deepEqual(s, {
    username: 'ace',
    character: 'duke',
    streak: 2,
    longestStreak: 2,
    stickers: 2,
    bestHop: DUKE_BEST_GEMS,
    bestDrift: TURBO_BEST_BUGS + 4,
    bestBrawl: 0,
    // The four starters, Duke (gems) and Turbo (bugs).
    unlocked: 6,
    characters: CHARACTERS.length,
  });
  // Reading a card writes nothing.
  assert.equal(store.keys().length, before);
  assert.equal(await store.hGet(keys.user(id), 'character'), 'duke');

  // A missed day ends the streak shown, not the longest one.
  const later = await playerStats(store, 'ace', 8);
  assert.equal(later?.streak, 0);
  assert.equal(later?.longestStreak, 2);
});

void test('playerStats is null for a name that never ranked', async () => {
  const store = memoryStore();
  await submitToBoard(store, allTimeBoardFor('hop'), 't2_a', packScore(3, 9_000), meta('someone_else'));
  assert.equal(await playerStats(store, 'ghost', 3), null);
});

void test('a player with only a board row gets zeros, not an error', async () => {
  const store = memoryStore();
  await submitToBoard(store, allTimeBoardFor('brawl'), 't2_new', packDrift(7, 22_000), meta('newbie'));
  const s = await playerStats(store, 'newbie', 3, 'brawl');
  assert.equal(s?.bestBrawl, 7);
  assert.equal(s?.bestHop, 0);
  assert.equal(s?.streak, 0);
  assert.equal(s?.stickers, 0);
  assert.equal(s?.unlocked, CHARACTERS.filter((c) => c.unlock === null).length);
});
