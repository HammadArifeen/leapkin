import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TWIST_PARAMS,
  MAPS,
  MAP_NAMES,
  TWISTS,
  dateForDay,
  dayConfigParts,
  dayForTwist,
  goalCap,
  goalText,
  goalValue,
  dayInfo,
  dayNumberFor,
  mapForDay,
  seedForDay,
  twistForDay,
} from './days.ts';

void test('dayNumberFor: day 1 is 2026-12-06 UTC', () => {
  assert.equal(dayNumberFor(new Date('2026-12-06T00:00:00Z')), 1);
  assert.equal(dayNumberFor(new Date('2026-12-06T23:59:59Z')), 1);
  assert.equal(dayNumberFor(new Date('2026-12-07T00:00:00Z')), 2);
  assert.equal(dayNumberFor(new Date('2026-12-08T23:59:59Z')), 3);
  assert.equal(dayNumberFor(new Date('2026-12-05T23:59:59Z')), 0);
});

void test('dateForDay is the inverse of dayNumberFor', () => {
  assert.equal(dateForDay(1), '2026-12-06');
  assert.equal(dateForDay(3), '2026-12-08');
  assert.equal(dateForDay(27), '2027-01-01');
  for (let d = 1; d < 400; d++) {
    assert.equal(dayNumberFor(new Date(`${dateForDay(d)}T12:00:00Z`)), d);
  }
});

void test('seedForDay is a deterministic uint32 that differs day to day', () => {
  for (let d = 1; d < 1000; d++) {
    const s = seedForDay(d);
    assert.equal(s, seedForDay(d));
    assert.ok(Number.isInteger(s) && s >= 0 && s <= 0xffffffff);
    assert.notEqual(s, seedForDay(d + 1));
  }
});

void test('twistForDay never repeats two days running and uses every twist', () => {
  const seen = new Set<string>();
  for (let d = -20; d < 2000; d++) {
    assert.notEqual(twistForDay(d).id, twistForDay(d + 1).id, `day ${d}`);
    assert.equal(twistForDay(d).id, twistForDay(d).id);
    seen.add(twistForDay(d).id);
  }
  assert.equal(seen.size, TWISTS.length);
});

void test('dayForTwist finds a day on or after the start for every twist', () => {
  for (const from of [-7, 1, 3, 10, 11, 357]) {
    for (const t of TWISTS) {
      const d = dayForTwist(t.id, from);
      assert.ok(d >= from && d < from + TWISTS.length * 2, `${t.id} from ${from}`);
      assert.equal(twistForDay(d).id, t.id);
    }
    assert.equal(dayForTwist(twistForDay(from).id, from), from);
    assert.equal(dayForTwist('nope', from), from);
  }
});

void test('twists carry the tuned params on top of the defaults', () => {
  assert.deepEqual(DEFAULT_TWIST_PARAMS, {
    gravityMul: 1,
    jumpMul: 1,
    speedMul: 1,
    gemCount: 1,
    startDelay: 0,
    gemDrift: 0,
    magnet: 0,
    grip: 1,
    wind: 0,
    size: 1,
    paint: 0,
    bounce: 0,
  });
  const byId = Object.fromEntries(TWISTS.map((t) => [t.id, t.params]));
  assert.deepEqual(byId['moon'], { ...DEFAULT_TWIST_PARAMS, gravityMul: 0.55, jumpMul: 0.8 });
  assert.deepEqual(byId['bighops'], { ...DEFAULT_TWIST_PARAMS, jumpMul: 1.2 });
  assert.deepEqual(byId['gemrain'], { ...DEFAULT_TWIST_PARAMS, gemCount: 2 });
  assert.deepEqual(byId['magnet'], { ...DEFAULT_TWIST_PARAMS, magnet: 56 });
  assert.deepEqual(byId['zippy'], { ...DEFAULT_TWIST_PARAMS, speedMul: 1.25 });
  assert.deepEqual(byId['ice'], { ...DEFAULT_TWIST_PARAMS, grip: 0.25 });
  assert.deepEqual(byId['windy'], { ...DEFAULT_TWIST_PARAMS, wind: 24 });
  assert.deepEqual(byId['tiny'], { ...DEFAULT_TWIST_PARAMS, size: 0.7 });
  assert.deepEqual(byId['paint'], { ...DEFAULT_TWIST_PARAMS, paint: 1 });
  assert.deepEqual(byId['boing'], { ...DEFAULT_TWIST_PARAMS, bounce: 1 });
  assert.equal(TWISTS.length, 10);
  assert.equal(new Set(TWISTS.map((t) => t.id)).size, TWISTS.length);
  for (const t of TWISTS) assert.ok(t.desc.length > 0 && t.desc.length < 70, t.desc);
  // no twist moves hazard timing
  for (const t of TWISTS) assert.equal(t.params.startDelay, 0, t.id);
});

void test('mapForDay never repeats two days running and uses every desk', () => {
  const seen = new Set<string>();
  for (let d = -20; d < 2000; d++) {
    assert.notEqual(mapForDay(d), mapForDay(d + 1), `day ${d}`);
    seen.add(mapForDay(d));
  }
  assert.equal(seen.size, MAPS.length);
});

void test('twist and desk cycles are not locked together', () => {
  const pairs = new Set<string>();
  for (let d = 1; d <= 90; d++) pairs.add(`${twistForDay(d).id}/${mapForDay(d)}`);
  // random pairing gives about 57 of 90; locked cycles would give about 10
  assert.ok(pairs.size > 40, `only ${pairs.size} distinct twist/desk pairs`);
});

void test('dayInfo bundles the day', () => {
  const info = dayInfo(2);
  assert.equal(info.day, 2);
  assert.equal(info.dateUtc, '2026-12-07');
  assert.equal(info.seed, seedForDay(2));
  assert.equal(info.twist.id, twistForDay(2).id);
  assert.equal(info.map, mapForDay(2));
  assert.deepEqual(dayConfigParts(info), {
    twist: info.twist.params,
    twistId: info.twist.id,
    twistName: info.twist.name,
    map: info.map,
    goalName: info.twist.goal.name,
    goalWord: info.twist.goal.word,
    goalCap: info.twist.goal.cap,
  });
});

void test('every twist has its own side quest', () => {
  const names = new Set(TWISTS.map((t) => t.goal.name));
  assert.equal(names.size, TWISTS.length);
  for (const t of TWISTS) {
    assert.ok(t.goal.word.length > 0 && t.goal.how.length > 0, t.id);
    // Fits the one-line how-to on the start screen.
    assert.ok(t.goal.how.length <= 48, `${t.id}: ${t.goal.how}`);
  }
  const goal = (id: string) => TWISTS.find((t) => t.id === id)!.goal;
  assert.equal(goal('paint').unit, 'pct10');
  assert.equal(goal('magnet').unit, 'tenths');
  assert.deepEqual(
    TWISTS.map((t) => [t.id, t.goal.name]),
    [
      ['moon', 'Stars Caught'],
      ['bighops', 'Hop-overs'],
      ['gemrain', 'Sky Catches'],
      ['magnet', 'Seconds Still'],
      ['zippy', 'Meters Zipped'],
      ['ice', 'Meters Glided'],
      ['windy', 'Leaves Caught'],
      ['tiny', 'Near Misses'],
      ['paint', 'Floor Painted'],
      ['boing', 'Ricochets'],
    ]
  );
});

void test('goalText and goalValue read naturally', () => {
  const goal = (id: string) => TWISTS.find((t) => t.id === id)!.goal;
  assert.equal(goalText(goal('moon'), 4), '4 STARS CAUGHT');
  assert.equal(goalText(goal('moon'), 1), '1 STAR CAUGHT');
  assert.equal(goalText(goal('gemrain'), 1), '1 SKY CATCH');
  assert.equal(goalText(goal('tiny'), 1), '1 NEAR MISS');
  assert.equal(goalText(goal('windy'), 1), '1 LEAF CAUGHT');
  assert.equal(goalText(goal('bighops'), 1), '1 HOP-OVER');
  assert.equal(goalText(goal('zippy'), 347), '347 METERS ZIPPED');
  assert.equal(goalText(goal('zippy'), 1), '1 METER ZIPPED');
  assert.equal(goalText(goal('magnet'), 123), '12.3 SECONDS STILL');
  assert.equal(goalValue(goal('magnet'), 5), '0.5');
  assert.equal(goalText(goal('paint'), 234), '23.4% FLOOR PAINTED');
  assert.equal(goalValue(goal('paint'), 1000), '100.0%');
});

void test('goalCap grows with gems, so a quest cannot be farmed on one gem', () => {
  const goal = (id: string) => TWISTS.find((t) => t.id === id)!.goal;
  // Sky catches are gems: never more than the gems.
  assert.equal(goalCap(goal('gemrain'), 7), 7);
  assert.equal(goalCap(goal('gemrain'), 0), 0);
  assert.equal(goalCap(goal('paint'), 0), 60);
  assert.equal(goalCap(goal('paint'), 50), 1000);
  for (const t of TWISTS) {
    assert.ok(goalCap(t.goal, 20) > goalCap(t.goal, 1), t.id);
    assert.ok(goalCap(t.goal, 1) < goalCap(t.goal, 20) / 5, t.id);
  }
});

void test('every desk has a name, and every twist has art', async () => {
  const { existsSync } = await import('node:fs');
  for (const m of MAPS) {
    assert.ok(MAP_NAMES[m].length > 0, m);
    assert.ok(existsSync(new URL(`../../public/art/maps/${m}_thumb.png`, import.meta.url)), `${m} thumb`);
    assert.ok(existsSync(new URL(`../../public/art/maps/${m}_board.png`, import.meta.url)), `${m} board`);
  }
  for (const t of TWISTS) {
    assert.ok(existsSync(new URL(`../../public/art/twists/${t.id}.png`, import.meta.url)), `${t.id} icon`);
  }
});
