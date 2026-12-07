// The live hop room. During a run: the latest `pos` from Godot goes to
// `POST /api/live` about once a second; other players arrive over Devvit
// realtime (`live_<day>`) and are handed to Godot as a `live` command twice a
// second (players seen in the last 3 s). Everything fails silently.

import type { CharacterId, LivePlayer } from '../shared/api';
import { liveChannel } from '../shared/api';
import { api } from './api';
import { send } from './bridge';
import { listenLive, myUserId } from './devvit';

const POST_EVERY_MS = 1000;
const GODOT_EVERY_MS = 500;
const STALE_MS = 3000;

type Seen = { player: LivePlayer; at: number };

let channelDay: number | null = null;
let disconnect: (() => void) | null = null;
const seen = new Map<string, Seen>();

let running = false;
let character: CharacterId = 'leapkin';
let latest: { x: number; y: number; h: number; s: number } | null = null;
let dirty = false;
let inFlight = false;
let failures = 0;
let postTimer = 0;
let godotTimer = 0;
let lastSentPlayers = '';
let onCount: ((n: number) => void) | null = null;

function isLivePlayer(v: unknown): v is LivePlayer {
  if (typeof v !== 'object' || v === null) return false;
  const r: Record<string, unknown> = { ...v };
  return (
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    typeof r.character === 'string' &&
    typeof r.x === 'number' &&
    typeof r.y === 'number'
  );
}

function connect(day: number): void {
  if (channelDay === day && disconnect) return;
  disconnect?.();
  channelDay = day;
  const me = myUserId();
  disconnect = listenLive(liveChannel(day), (msg) => {
    if (!isLivePlayer(msg)) return;
    if (me && msg.id === me) return;
    seen.set(msg.id, { player: msg, at: Date.now() });
  });
}

function pushToGodot(): void {
  const now = Date.now();
  const players: LivePlayer[] = [];
  for (const [id, s] of seen) {
    if (now - s.at > STALE_MS) seen.delete(id);
    else players.push(s.player);
  }
  const key = JSON.stringify(players);
  // Keep Godot's list fresh, but don't spam identical empty lists.
  if (players.length === 0 && lastSentPlayers === '[]') return;
  lastSentPlayers = players.length === 0 ? '[]' : key;
  send({ type: 'live', players });
}

async function postPos(): Promise<void> {
  if (!running || !dirty || !latest || inFlight) return;
  // Back off after repeated failures (outside Reddit, rate limits).
  if (failures >= 3 && Math.random() < 0.8) return;
  inFlight = true;
  dirty = false;
  try {
    const res = await api.live({ ...latest, character });
    failures = 0;
    onCount?.(res.liveCount);
  } catch {
    failures++;
  } finally {
    inFlight = false;
  }
}

export const live = {
  /** Starts relaying for a run on `day`. */
  start(day: number, char: CharacterId, countCallback: (n: number) => void): void {
    character = char;
    onCount = countCallback;
    running = true;
    latest = null;
    dirty = false;
    connect(day);
    window.clearInterval(postTimer);
    window.clearInterval(godotTimer);
    postTimer = window.setInterval(() => void postPos(), POST_EVERY_MS);
    godotTimer = window.setInterval(pushToGodot, GODOT_EVERY_MS);
  },

  pos(x: number, y: number, h: number, s: number): void {
    if (!running) return;
    latest = { x, y, h, s };
    dirty = true;
  },

  /** Stops sending our position (the channel stays open for the next run). */
  stop(): void {
    running = false;
    window.clearInterval(postTimer);
    postTimer = 0;
  },

  /** Players seen in the last few seconds (for counts on the screens). */
  activeCount(): number {
    const now = Date.now();
    let n = 0;
    for (const s of seen.values()) if (now - s.at <= STALE_MS) n++;
    return n;
  },
};
