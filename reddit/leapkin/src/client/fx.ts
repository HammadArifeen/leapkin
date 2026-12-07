// Pixel effects drawn on low-resolution canvases scaled up with
// image-rendering: pixelated: paper confetti, the turning sunburst behind the
// selected character, and the sticker pedestal it stands on.

import { INK } from './ui';

type Rgb = [number, number, number];

function rgb(hex: string): Rgb {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// ------------------------------------------------------------------ confetti

type Bit = { x: number; y: number; vx: number; vy: number; color: string; phase: number; spin: number; age: number };

const CONFETTI_PX = 3;
let fxCanvas: HTMLCanvasElement | null = null;
let fxCtx: CanvasRenderingContext2D | null = null;
const bits: Bit[] = [];
let fxRaf = 0;
let fxLast = 0;

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (!fxCanvas) {
    fxCanvas = document.createElement('canvas');
    fxCanvas.className = 'fx-canvas';
    document.body.appendChild(fxCanvas);
    fxCtx = fxCanvas.getContext('2d');
  }
  const w = Math.ceil(window.innerWidth / CONFETTI_PX);
  const h = Math.ceil(window.innerHeight / CONFETTI_PX);
  if (fxCanvas.width !== w || fxCanvas.height !== h) {
    fxCanvas.width = w;
    fxCanvas.height = h;
  }
  return fxCtx;
}

/** Bursts paper confetti from a point given in CSS pixels. */
export function confetti(x: number, y: number, colors: string[], count = 48, power = 1): void {
  if (!ensureCanvas()) return;
  const cx = x / CONFETTI_PX;
  const cy = y / CONFETTI_PX;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
    const v = (1.6 + Math.random() * 2.6) * power;
    bits.push({
      x: cx + (Math.random() - 0.5) * 6,
      y: cy + (Math.random() - 0.5) * 4,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 0.6,
      color: colors[i % colors.length] ?? '#ffc93c',
      phase: Math.random() * Math.PI * 2,
      spin: 0.18 + Math.random() * 0.25,
      age: 0,
    });
  }
  if (bits.length > 600) bits.splice(0, bits.length - 600);
  if (!fxRaf) {
    fxLast = performance.now();
    fxRaf = requestAnimationFrame(stepConfetti);
  }
}

function stepConfetti(now: number): void {
  const g = fxCtx;
  const canvas = fxCanvas;
  if (!g || !canvas) return;
  const dt = Math.min(3, (now - fxLast) / 16.67);
  fxLast = now;
  g.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    if (!b) continue;
    b.age += dt;
    b.phase += b.spin * dt;
    b.vy = Math.min(b.vy + 0.075 * dt, 0.9);
    b.vx *= Math.pow(0.975, dt);
    b.x += (b.vx + Math.sin(b.phase) * 0.35) * dt;
    b.y += b.vy * dt;
    if (b.y > canvas.height + 4 || b.age > 360) {
      bits.splice(i, 1);
      continue;
    }
    const flip = Math.sin(b.phase);
    g.fillStyle = b.color;
    const px = Math.round(b.x);
    const py = Math.round(b.y);
    if (flip > 0.35) g.fillRect(px, py, 2, 1);
    else if (flip < -0.35) g.fillRect(px, py, 1, 2);
    else g.fillRect(px, py, 1, 1);
  }
  fxRaf = bits.length > 0 ? requestAnimationFrame(stepConfetti) : 0;
  if (!fxRaf) g.clearRect(0, 0, canvas.width, canvas.height);
}

/** A little dust puff of paper bits, e.g. where a sticker slaps down. */
export function puff(x: number, y: number, width: number, colors: string[] = ['#ffffff', '#efe2c8', '#e4d1ae']): void {
  confetti(x - width * 0.35, y, colors, 7, 0.5);
  confetti(x + width * 0.35, y, colors, 7, 0.5);
  confetti(x, y, colors, 6, 0.7);
}

// ------------------------------------------------------------------ sunburst

/** Draws pixel sunburst rays with a dithered fade, rotated by `angle` radians. */
export function drawRays(canvas: HTMLCanvasElement, colors: [string, string], angle: number, rays = 12): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = g.createImageData(w, h);
  const [a, b] = [rgb(colors[0]), rgb(colors[1])];
  const cx = w / 2;
  const cy = h / 2;
  const rmax = Math.min(w, h) / 2;
  const sector = (Math.PI * 2) / rays;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.sqrt(dx * dx + dy * dy) / rmax;
      if (d >= 1) continue;
      const fade = d < 0.45 ? 1 : 1 - (d - 0.45) / 0.55;
      if (fade * 1.05 < (BAYER[(y & 3) * 4 + (x & 3)] ?? 0.5)) continue;
      let ang = Math.atan2(dy, dx) + angle;
      ang = ((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const inRay = Math.floor(ang / sector) % 2 === 0;
      const glow = d < 0.22;
      if (!inRay && !glow) continue;
      const c = glow ? b : a;
      const o = (y * w + x) * 4;
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ pedestal

export const PEDESTAL_W = 24;
export const PEDESTAL_H = 14;
/** Where the character's feet stand, in pedestal pixels from the top. */
export const PEDESTAL_FOOT_Y = 5;

/** Draws the sticker pedestal: cream top, a band in the character's colours. */
export function drawPedestal(canvas: HTMLCanvasElement, band: string, bandDark: string, bandHi: string): void {
  canvas.width = PEDESTAL_W;
  canvas.height = PEDESTAL_H;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, PEDESTAL_W, PEDESTAL_H);
  const cx = 11.5;
  const rx = 11;
  const ry = 4.5;
  const topY = 4.8;
  const botY = 7.8;
  const inside = (x: number, y: number, inset: number): boolean => {
    const px = x + 0.5;
    const py = y + 0.5;
    const ex = rx - inset;
    const ey = ry - inset;
    const e = (yc: number): boolean => ((px - cx) / ex) ** 2 + ((py - yc) / ey) ** 2 <= 1;
    return e(topY) || e(botY) || (Math.abs(px - cx) <= ex && py >= topY && py <= botY);
  };
  const onTop = (x: number, y: number, inset: number): boolean => {
    const px = x + 0.5;
    const py = y + 0.5;
    return ((px - cx) / (rx - inset)) ** 2 + ((py - topY) / (ry - inset)) ** 2 <= 1;
  };
  const put = (x: number, y: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  };
  // shadow
  for (let y = 0; y < PEDESTAL_H; y++)
    for (let x = 0; x < PEDESTAL_W; x++) if (inside(x - 1, y - 1, 0) && !inside(x, y, 0)) put(x, y, 'rgba(42,29,14,0.3)');
  for (let y = 0; y < PEDESTAL_H; y++) {
    for (let x = 0; x < PEDESTAL_W; x++) {
      if (!inside(x, y, 0)) continue;
      if (!inside(x, y, 1)) {
        put(x, y, '#ffffff');
        continue;
      }
      if (!inside(x, y, 2)) {
        put(x, y, INK);
        continue;
      }
      if (onTop(x, y, 2)) {
        put(x, y, y <= 2 ? '#ffffff' : y >= 7 ? '#f6ead4' : '#fff8ea');
      } else if (onTop(x, y, 1)) {
        put(x, y, INK);
      } else {
        const shine = x >= 3 && x <= 5;
        put(x, y, y >= PEDESTAL_H - 4 ? bandDark : shine ? bandHi : band);
      }
    }
  }
}
