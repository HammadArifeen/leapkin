import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TRACK_SAMPLES, decodeTrack, encodeTrack } from './track.ts';

void test('encode then decode round-trips', () => {
  const samples = [
    { x: 0, y: 0, h: 0, s: 0 },
    { x: -110, y: 80, h: 12, s: 1 },
    { x: 127, y: -128, h: 255, s: 255 },
    { x: 3, y: -7, h: 40, s: 99 },
  ];
  for (let n = 0; n <= samples.length; n++) {
    const part = samples.slice(0, n);
    assert.deepEqual(decodeTrack(encodeTrack(part)), part);
  }
});

void test('4 bytes per sample, base64', () => {
  const b64 = encodeTrack([{ x: 0, y: 0, h: 1, s: 2 }]);
  assert.equal(b64, 'gIABAg==');
  assert.match(encodeTrack([{ x: 1, y: 2, h: 3, s: 4 }, { x: 5, y: 6, h: 7, s: 8 }]), /^[A-Za-z0-9+/]+=*$/);
});

void test('values are rounded and clamped to 0..255', () => {
  const [p] = decodeTrack(encodeTrack([{ x: 500, y: -500, h: 999, s: -3 }]));
  assert.deepEqual(p, { x: 127, y: -128, h: 255, s: 0 });
  const [q] = decodeTrack(encodeTrack([{ x: 1.4, y: -1.6, h: 2.5, s: 300 }]));
  assert.deepEqual(q, { x: 1, y: -2, h: 3, s: 255 });
  const [r] = decodeTrack(encodeTrack([{ x: Number.NaN, y: 0, h: 0, s: 0 }]));
  assert.equal(r?.x, -128); // non-finite becomes byte 0
});

void test('more than 3000 samples are cut to the first 3000', () => {
  const many = Array.from({ length: 3500 }, (_, i) => ({ x: i % 50, y: 0, h: 0, s: i % 256 }));
  const out = decodeTrack(encodeTrack(many));
  assert.equal(out.length, MAX_TRACK_SAMPLES);
  assert.deepEqual(out[2999], { x: 2999 % 50, y: 0, h: 0, s: 2999 % 256 });
});

void test('bad input decodes to []', () => {
  assert.deepEqual(decodeTrack(''), []);
  assert.deepEqual(decodeTrack('!!not base64!!'), []);
  assert.deepEqual(decodeTrack('gA=='), []); // 1 byte: no whole sample
});
