// Tiny synthesised sound effects (WebAudio, no files). The context is created
// on the first user gesture, so nothing plays (or warns) before that.

type Note = { f: number; t: number; d: number; type?: OscillatorType; v?: number; slide?: number };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.14;
      master.connect(ctx.destination);
    } catch {
      muted = true;
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

/** Call from any pointerdown so later sounds are allowed. */
export function unlockAudio(): void {
  audio();
}

function play(notes: Note[]): void {
  const a = audio();
  if (!a || !master) return;
  const now = a.currentTime + 0.01;
  for (const n of notes) {
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = n.type ?? 'square';
    osc.frequency.setValueAtTime(n.f, now + n.t);
    if (n.slide) osc.frequency.exponentialRampToValueAtTime(n.slide, now + n.t + n.d);
    const v = n.v ?? 0.5;
    gain.gain.setValueAtTime(0.0001, now + n.t);
    gain.gain.exponentialRampToValueAtTime(v, now + n.t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now + n.t);
    osc.stop(now + n.t + n.d + 0.02);
  }
}

export const sfx = {
  /** Button press. */
  tap(): void {
    play([{ f: 880, t: 0, d: 0.05, type: 'triangle', v: 0.35, slide: 620 }]);
  },
  /** Flipping to another character. */
  flip(): void {
    play([{ f: 300, t: 0, d: 0.09, type: 'square', v: 0.22, slide: 720 }]);
  },
  /** Landing thump. */
  land(): void {
    play([{ f: 180, t: 0, d: 0.08, type: 'triangle', v: 0.5, slide: 70 }]);
  },
  /** A character is picked: a bright little arpeggio. */
  pick(): void {
    play([
      { f: 523, t: 0, d: 0.07, v: 0.28 },
      { f: 659, t: 0.06, d: 0.07, v: 0.28 },
      { f: 784, t: 0.12, d: 0.07, v: 0.28 },
      { f: 1047, t: 0.18, d: 0.16, v: 0.3, type: 'triangle' },
    ]);
  },
  /** Tried a locked character. */
  locked(): void {
    play([
      { f: 233, t: 0, d: 0.09, type: 'square', v: 0.2 },
      { f: 196, t: 0.09, d: 0.14, type: 'square', v: 0.2 },
    ]);
  },
  /** Start a run. */
  go(): void {
    play([
      { f: 392, t: 0, d: 0.08, v: 0.25 },
      { f: 523, t: 0.07, d: 0.08, v: 0.25 },
      { f: 784, t: 0.14, d: 0.22, v: 0.3, type: 'triangle', slide: 1175 },
    ]);
  },
  /** Score count-up tick. */
  tick(i: number): void {
    play([{ f: 900 + Math.min(i, 40) * 18, t: 0, d: 0.035, type: 'square', v: 0.12 }]);
  },
  /** Score lands / new best. */
  score(): void {
    play([
      { f: 659, t: 0, d: 0.09, v: 0.25 },
      { f: 988, t: 0.08, d: 0.2, v: 0.28, type: 'triangle' },
    ]);
  },
  /** A sticker peeling off the title (switching modes). */
  whoosh(): void {
    play([
      { f: 220, t: 0, d: 0.16, type: 'sawtooth', v: 0.12, slide: 880 },
      { f: 660, t: 0.05, d: 0.12, type: 'triangle', v: 0.16, slide: 1320 },
    ]);
  },
  /** The new mode's sticker slapping down. */
  slap(): void {
    play([
      { f: 140, t: 0, d: 0.09, type: 'square', v: 0.45, slide: 55 },
      { f: 1200, t: 0, d: 0.03, type: 'square', v: 0.14, slide: 300 },
      { f: 523, t: 0.08, d: 0.06, type: 'triangle', v: 0.22 },
      { f: 784, t: 0.13, d: 0.12, type: 'triangle', v: 0.24 },
    ]);
  },
  /** New character unlocked. */
  unlock(): void {
    play([
      { f: 523, t: 0, d: 0.1, v: 0.25 },
      { f: 659, t: 0.1, d: 0.1, v: 0.25 },
      { f: 784, t: 0.2, d: 0.1, v: 0.25 },
      { f: 1047, t: 0.3, d: 0.12, v: 0.28 },
      { f: 784, t: 0.42, d: 0.08, v: 0.25 },
      { f: 1047, t: 0.5, d: 0.3, v: 0.3, type: 'triangle' },
    ]);
  },
};
