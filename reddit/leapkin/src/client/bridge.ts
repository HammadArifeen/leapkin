// Contract A, page side. Godot reaches `window.leapkinBridge` through
// `JavaScript.get_interface("leapkinBridge")`, calls `poll()` once per frame
// for queued commands, and `emit(json)` for each event.
//
// This module must be imported before the engine starts (main.ts does it first).
// `window.leapkinDebug.emit({...})` feeds fake events in for testing.

import type { CharacterId, GhostTrack, LivePlayer, RunConfig, RunMode } from '../shared/api';
import { isRunMode } from '../shared/api';

export type BridgeCommand =
  | { type: 'start'; config: RunConfig }
  /** The mode picked on the start screen, so the idle scene behind it matches. */
  | { type: 'mode'; mode: RunMode }
  | { type: 'ghosts'; ghosts: GhostTrack[] }
  | { type: 'stamps'; points: [number, number][] }
  | { type: 'live'; players: LivePlayer[] }
  | { type: 'character'; id: CharacterId };

export type PosEvent = { type: 'pos'; x: number; y: number; h: number; s: number };
export type RunEndEvent = {
  type: 'run_end';
  /** Missing in events from builds before modes: hop. */
  mode: RunMode;
  /** Gems (hop), bugs squashed (drift) or stickies peeled (brawl). */
  score: number;
  timeMs: number;
  /** The day's twist stat (what today's board ranks); 0 for drift and brawl. */
  goal: number;
  track: string;
  death: [number, number];
  /** Drift and brawl: the run lasted the whole 3:00. */
  survived: boolean;
};

export type GodotEvent =
  | { type: 'ready' }
  | { type: 'run_start' }
  | { type: 'gem'; score: number }
  | PosEvent
  | RunEndEvent;

type EventType = GodotEvent['type'];
type EventOf<T extends EventType> = Extract<GodotEvent, { type: T }>;
type Handler<T extends EventType> = (e: EventOf<T>) => void;

type LeapkinBridge = { emit(json: string): void; poll(): string };
type LeapkinDebug = {
  emit(event: unknown): void;
  /** Commands waiting for Godot (not cleared). */
  pending(): BridgeCommand[];
  /** Every command sent so far (for inspection in tests). */
  log: BridgeCommand[];
};

declare global {
  interface Window {
    leapkinBridge?: LeapkinBridge;
    leapkinDebug?: LeapkinDebug;
  }
}

const queue: BridgeCommand[] = [];
const sentLog: BridgeCommand[] = [];
const handlers: { [T in EventType]: Handler<T>[] } = {
  ready: [],
  run_start: [],
  gem: [],
  pos: [],
  run_end: [],
};
let readySeen = false;

/** Queues a command for Godot. Only the latest command of each type is kept. */
export function send(cmd: BridgeCommand): void {
  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i]?.type === cmd.type) queue.splice(i, 1);
  }
  queue.push(cmd);
  if (cmd.type !== 'live') {
    sentLog.push(cmd);
    if (sentLog.length > 50) sentLog.shift();
  }
}

export function on<T extends EventType>(type: T, fn: Handler<T>): void {
  handlers[type].push(fn);
}

export function isGodotReady(): boolean {
  return readySeen;
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Validates an event from Godot (or the debug hook). */
export function parseEvent(raw: unknown): GodotEvent | null {
  if (typeof raw !== 'object' || raw === null || !('type' in raw)) return null;
  const r: Record<string, unknown> = { ...raw };
  switch (r.type) {
    case 'ready':
      return { type: 'ready' };
    case 'run_start':
      return { type: 'run_start' };
    case 'gem': {
      const score = num(r.score);
      return score === null ? null : { type: 'gem', score };
    }
    case 'pos': {
      const x = num(r.x);
      const y = num(r.y);
      if (x === null || y === null) return null;
      return { type: 'pos', x, y, h: num(r.h) ?? 0, s: num(r.s) ?? 0 };
    }
    case 'run_end': {
      const score = num(r.score) ?? 0;
      const timeMs = num(r.timeMs) ?? 0;
      const track = typeof r.track === 'string' ? r.track : '';
      const d = Array.isArray(r.death) ? r.death : [];
      const death: [number, number] = [num(d[0]) ?? 0, num(d[1]) ?? 0];
      return {
        type: 'run_end',
        mode: isRunMode(r.mode) ? r.mode : 'hop',
        score: Math.max(0, Math.round(score)),
        timeMs: Math.max(0, Math.round(timeMs)),
        goal: Math.max(0, Math.round(num(r.goal) ?? 0)),
        track,
        death,
        survived: r.survived === true,
      };
    }
    default:
      return null;
  }
}

function dispatch(e: GodotEvent): void {
  if (e.type === 'ready') readySeen = true;
  // Narrowing a union of handler lists needs a per-type switch.
  switch (e.type) {
    case 'ready':
      for (const fn of handlers.ready) safe(() => fn(e));
      break;
    case 'run_start':
      for (const fn of handlers.run_start) safe(() => fn(e));
      break;
    case 'gem':
      for (const fn of handlers.gem) safe(() => fn(e));
      break;
    case 'pos':
      for (const fn of handlers.pos) safe(() => fn(e));
      break;
    case 'run_end':
      for (const fn of handlers.run_end) safe(() => fn(e));
      break;
  }
}

function safe(fn: () => void): void {
  try {
    fn();
  } catch (err) {
    console.error('[leapkin] bridge handler failed:', err);
  }
}

window.leapkinBridge = {
  emit(json: string): void {
    let raw: unknown;
    try {
      raw = JSON.parse(String(json));
    } catch {
      return;
    }
    const e = parseEvent(raw);
    if (e) dispatch(e);
  },
  poll(): string {
    if (queue.length === 0) return '[]';
    const out = JSON.stringify(queue);
    queue.length = 0;
    return out;
  },
};

window.leapkinDebug = {
  emit(event: unknown): void {
    const e = parseEvent(event);
    if (e) dispatch(e);
    else console.warn('[leapkin] debug event ignored:', event);
  },
  pending: () => [...queue],
  log: sentLog,
};
