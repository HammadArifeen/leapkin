// Sprite-sheet animator for the 24x24 character sheets (288x72, 3 rows).
//
// Row 0: idle, 8 frames (6-7 are the personality beat).
// Row 1: picked, 12 frames (crouch, launch, spin, land, grin).
// Row 2: in-game frames [idle, blink, hop, land, look, hit, walk1, walk2].
//
// Frames are shown by moving a pixelated, integer-scaled background. One shared
// requestAnimationFrame loop drives every sprite on the page.

import type { CharacterId } from '../shared/api';
import { sheetUrl } from './chars';

export const FRAME = 24;

/** One frame: column, row, how long it shows, and hop height in art pixels. */
export type Frame = { c: number; r: number; ms: number; y?: number };

const PICKED: Frame[] = [
  { c: 0, r: 1, ms: 90 },
  { c: 1, r: 1, ms: 110 },
  { c: 2, r: 1, ms: 60, y: 5 },
  { c: 3, r: 1, ms: 60, y: 11 },
  { c: 4, r: 1, ms: 70, y: 15 },
  { c: 5, r: 1, ms: 70, y: 17 },
  { c: 6, r: 1, ms: 80, y: 17 },
  { c: 7, r: 1, ms: 80, y: 14 },
  { c: 8, r: 1, ms: 70, y: 7 },
  { c: 9, r: 1, ms: 120 },
  { c: 10, r: 1, ms: 170 },
  { c: 11, r: 1, ms: 320 },
];

const BREATHE: Frame[] = [
  { c: 0, r: 0, ms: 260 },
  { c: 1, r: 0, ms: 160 },
  { c: 2, r: 0, ms: 160 },
  { c: 3, r: 0, ms: 260 },
  { c: 2, r: 0, ms: 160 },
  { c: 1, r: 0, ms: 160 },
];

const BLINK: Frame[] = [{ c: 4, r: 0, ms: 120 }];

const BEAT: Frame[] = [
  { c: 5, r: 0, ms: 220 },
  { c: 6, r: 0, ms: 150 },
  { c: 7, r: 0, ms: 150 },
  { c: 6, r: 0, ms: 150 },
  { c: 7, r: 0, ms: 380 },
  { c: 5, r: 0, ms: 200 },
];

const active = new Set<Sprite>();
let rafId = 0;

function loop(now: number): void {
  for (const s of active) s.tick(now);
  rafId = active.size > 0 ? requestAnimationFrame(loop) : 0;
}

function wake(s: Sprite): void {
  active.add(s);
  if (!rafId) rafId = requestAnimationFrame(loop);
}

export class Sprite {
  readonly el: HTMLDivElement;
  private scale: number;
  private id: CharacterId;
  private locked: boolean;
  private seq: Frame[] = [];
  private index = 0;
  private frameStart = 0;
  private looping = false;
  private idling = false;
  private nextBeat = 0;
  private resolveDone: (() => void) | null = null;

  constructor(id: CharacterId, scale: number, locked = false, className = 'sprite') {
    this.el = document.createElement('div');
    this.el.className = className;
    this.id = id;
    this.locked = locked;
    this.scale = scale;
    this.applySheet();
    this.show({ c: 0, r: 0, ms: 0 });
  }

  get character(): CharacterId {
    return this.id;
  }

  setScale(scale: number): void {
    if (scale === this.scale) return;
    this.scale = scale;
    this.applySheet();
    const f = this.seq[this.index];
    this.show(f ?? { c: 0, r: 0, ms: 0 });
  }

  setChar(id: CharacterId, locked = false): void {
    this.id = id;
    this.locked = locked;
    this.applySheet();
  }

  /** Shows one frame and stops animating. */
  still(c: number, r: number): void {
    this.stop();
    this.show({ c, r, ms: 0 });
  }

  /** Plays a sequence once (resolves at its end) or forever. */
  play(seq: Frame[], loop = false): Promise<void> {
    this.finish();
    this.idling = false;
    this.seq = seq;
    this.looping = loop;
    this.index = 0;
    this.frameStart = performance.now();
    const first = seq[0];
    if (first) this.show(first);
    wake(this);
    return new Promise((resolve) => {
      this.resolveDone = resolve;
    });
  }

  /** The picked animation: crouch, spinning hop, squashy landing, grin. */
  picked(): Promise<void> {
    return this.play(PICKED);
  }

  /** Idle loop with blinks and a personality beat every few seconds. */
  idle(): void {
    this.finish();
    this.idling = true;
    this.looping = false;
    this.nextBeat = performance.now() + 1800 + Math.random() * 2200;
    this.seq = BREATHE;
    this.index = 0;
    this.frameStart = performance.now();
    const first = this.seq[0];
    if (first) this.show(first);
    wake(this);
  }

  stop(): void {
    this.finish();
    this.idling = false;
    active.delete(this);
  }

  tick(now: number): void {
    const f = this.seq[this.index];
    if (!f) {
      active.delete(this);
      return;
    }
    if (now - this.frameStart < f.ms) return;
    this.frameStart = now;
    this.index++;
    if (this.index >= this.seq.length) {
      if (this.idling) {
        this.seq = this.nextIdleChunk(now);
        this.index = 0;
      } else if (this.looping) {
        this.index = 0;
      } else {
        this.index = this.seq.length - 1;
        active.delete(this);
        this.finish();
        return;
      }
    }
    const next = this.seq[this.index];
    if (next) this.show(next);
  }

  private nextIdleChunk(now: number): Frame[] {
    if (now >= this.nextBeat) {
      this.nextBeat = now + 3800 + Math.random() * 3200;
      return BEAT;
    }
    return Math.random() < 0.35 ? BLINK.concat(BREATHE) : BREATHE;
  }

  private finish(): void {
    const done = this.resolveDone;
    this.resolveDone = null;
    done?.();
  }

  private applySheet(): void {
    const s = this.scale;
    const st = this.el.style;
    st.width = `${FRAME * s}px`;
    st.height = `${FRAME * s}px`;
    st.backgroundImage = `url(${sheetUrl(this.id, this.locked)})`;
    st.backgroundSize = `${288 * s}px ${72 * s}px`;
  }

  private show(f: Frame): void {
    const s = this.scale;
    const st = this.el.style;
    st.backgroundPosition = `${-f.c * FRAME * s}px ${-f.r * FRAME * s}px`;
    const y = f.y ?? 0;
    st.transform = y ? `translateY(${-y * s}px)` : '';
  }
}

/** A static frame from a character sheet, at a given scale (for rows and chips). */
export function charIcon(id: CharacterId, scale: number, locked = false, className = 'char-icon'): HTMLDivElement {
  const s = new Sprite(id, scale, locked, className);
  return s.el;
}
