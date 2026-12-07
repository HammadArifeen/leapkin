/**
 * Ghost track codec (Contract A). 10 samples/s, 4 bytes per sample:
 * x+128, y+128, hop height h, score s, each rounded and clamped to 0..255.
 * Base64 without Buffer/btoa so it runs the same in browsers and Node.
 */

export type TrackSample = { x: number; y: number; h: number; s: number };

export const MAX_TRACK_SAMPLES = 3000;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX: Record<string, number> = {};
for (let i = 0; i < B64.length; i++) B64_INDEX[B64[i]!] = i;

const byte = (v: number): number => {
  const n = Math.round(Number.isFinite(v) ? v : 0);
  return n < 0 ? 0 : n > 255 ? 255 : n;
};

const toBase64 = (bytes: Uint8Array): string => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!;
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63]! : '=';
    out += i + 2 < bytes.length ? B64[n & 63]! : '=';
  }
  return out;
};

/** Returns null on characters outside the base64 alphabet. */
const fromBase64 = (text: string): Uint8Array | null => {
  const clean = text.replace(/=+$/, '');
  const bytes: number[] = [];
  let acc = 0;
  let bits = 0;
  for (const ch of clean) {
    const v = B64_INDEX[ch];
    if (v === undefined) return null;
    acc = ((acc << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acc >> bits) & 255);
    }
  }
  return Uint8Array.from(bytes);
};

export const encodeTrack = (samples: readonly TrackSample[]): string => {
  const n = Math.min(samples.length, MAX_TRACK_SAMPLES);
  const bytes = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = samples[i]!;
    bytes[i * 4] = byte(p.x + 128);
    bytes[i * 4 + 1] = byte(p.y + 128);
    bytes[i * 4 + 2] = byte(p.h);
    bytes[i * 4 + 3] = byte(p.s);
  }
  return toBase64(bytes);
};

/** Decodes a track; invalid input gives []. A trailing partial sample is dropped. */
export const decodeTrack = (b64: string): TrackSample[] => {
  if (typeof b64 !== 'string' || b64.length === 0) return [];
  const bytes = fromBase64(b64);
  if (!bytes) return [];
  const n = Math.min(Math.floor(bytes.length / 4), MAX_TRACK_SAMPLES);
  const out: TrackSample[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x: bytes[i * 4]! - 128,
      y: bytes[i * 4 + 1]! - 128,
      h: bytes[i * 4 + 2]!,
      s: bytes[i * 4 + 3]!,
    });
  }
  return out;
};
