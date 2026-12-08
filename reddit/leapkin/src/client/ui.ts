// Small DOM helpers plus the die-cut sticker frames every panel and button uses.
//
// A sticker frame is a 9-slice image drawn here at runtime (so it is crisp at
// any devicePixelRatio): fill, a 1 px ink line, a 3 px white border with
// stair-stepped corners, and a translucent ink shadow 3 px down-right. A
// pressed variant moves the shadow in so a button looks pushed into the paper.

export const INK = '#2a1d0e';
export const PAPER = '#f3e6cf';

export const PALETTE = {
  white: { fill: '#fffaf0', hi: '#ffffff', lo: '#efe2c8' },
  paper: { fill: '#f3e6cf', hi: '#fbf3e3', lo: '#e4d1ae' },
  yellow: { fill: '#ffc93c', hi: '#fff09a', lo: '#f2961f' },
  pink: { fill: '#ff5fa2', hi: '#ffa6cb', lo: '#d93f80' },
  red: { fill: '#f2473f', hi: '#ff8a7a', lo: '#c22f2f' },
  navy: { fill: '#26304f', hi: '#3c4a73', lo: '#1a2138' },
  mint: { fill: '#7ef0b0', hi: '#d8ffe9', lo: '#3fbf86' },
  teal: { fill: '#1f6f66', hi: '#2d8a7f', lo: '#16524b' },
  coral: { fill: '#ff7a9a', hi: '#ffb3c4', lo: '#d9486c' },
  ink: { fill: '#2a1d0e', hi: '#45331d', lo: '#1c1309' },
} as const;

export type StickerColor = keyof typeof PALETTE;

/** Slice sizes of the frame image, in art pixels: top, right, bottom, left. */
const SLICE = { t: 5, r: 7, b: 9, l: 4 } as const;
const FRAME_W = SLICE.l + 2 + SLICE.r; // 13
const FRAME_H = SLICE.t + 2 + SLICE.b; // 16
const WHITE_W = 3;
const SHADOW_OFF = 3;
const SHADOW = 'rgba(42, 29, 14, 0.3)';

/** Inside test for a rect with stair-stepped corners of radius r (0..3). */
function inRounded(x: number, y: number, x0: number, y0: number, x1: number, y1: number, r: number): boolean {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const dx = Math.min(x - x0, x1 - x);
  const dy = Math.min(y - y0, y1 - y);
  if (dx < r && dy < r) return dx + dy >= r - 1;
  return true;
}

function drawFrame(color: StickerColor, pressed: boolean, k: number): string {
  const pal = PALETTE[color];
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W * k;
  canvas.height = FRAME_H * k;
  const g = canvas.getContext('2d');
  if (!g) return '';
  const wx1 = FRAME_W - 1 - SHADOW_OFF;
  const wy1 = FRAME_H - 1 - SHADOW_OFF;
  const so = pressed ? 1 : SHADOW_OFF;
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      let col: string | null = null;
      if (inRounded(x, y, 0, 0, wx1, wy1, 3)) {
        col = '#ffffff';
        if (inRounded(x, y, WHITE_W, WHITE_W, wx1 - WHITE_W, wy1 - WHITE_W, 2)) {
          col = INK;
          if (inRounded(x, y, WHITE_W + 1, WHITE_W + 1, wx1 - WHITE_W - 1, wy1 - WHITE_W - 1, 0)) {
            col = pal.fill;
            if (y === WHITE_W + 1) col = pal.hi;
            if (y >= wy1 - WHITE_W - 2) col = pal.lo;
          }
        }
      } else if (inRounded(x, y, so, so, wx1 + so, wy1 + so, 3)) {
        col = SHADOW;
      }
      if (col) {
        g.fillStyle = col;
        g.fillRect(x * k, y * k, k, k);
      }
    }
  }
  return canvas.toDataURL('image/png');
}

let stickersInstalled = false;

/**
 * Writes `--stk-<color>` / `--stk-<color>-p` CSS variables (frame images) and
 * `--stk-slice` (slice numbers for this devicePixelRatio) onto :root.
 */
export function installStickers(): void {
  if (stickersInstalled) return;
  stickersInstalled = true;
  const k = Math.max(1, Math.min(4, Math.round(window.devicePixelRatio || 1)));
  const root = document.documentElement.style;
  for (const color of Object.keys(PALETTE)) {
    if (!isStickerColor(color)) continue;
    root.setProperty(`--stk-${color}`, `url(${drawFrame(color, false, k)})`);
    root.setProperty(`--stk-${color}-p`, `url(${drawFrame(color, true, k)})`);
  }
  root.setProperty('--stk-slice', `${SLICE.t * k} ${SLICE.r * k} ${SLICE.b * k} ${SLICE.l * k} fill`);
}

function isStickerColor(c: string): c is StickerColor {
  return c in PALETTE;
}

// ---------------------------------------------------------------- DOM helpers

export function $(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`#${id} missing`);
  return node;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Restarts a CSS animation class on an element. */
export function replay(node: HTMLElement, className: string): void {
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** `83450` -> `1:23.4` */
export function fmtTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 100));
  const tenths = total % 10;
  const secs = Math.floor(total / 10);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
}

/** `161000` -> `2:41` (whole seconds, for drift's clock). */
export function fmtClock(ms: number): string {
  const secs = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}

/** `'2026-12-06'` -> `'DEC 06'` */
export function fmtDate(dateUtc: string): string {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const [, mm, dd] = dateUtc.split('-');
  const m = months[Number(mm) - 1] ?? '';
  return `${m} ${dd ?? ''}`.trim();
}

/** Time until the next UTC midnight, as `5H 12M`. */
export function untilTomorrow(now = Date.now()): string {
  const next = Math.floor(now / 86_400_000 + 1) * 86_400_000;
  const mins = Math.max(1, Math.ceil((next - now) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}H ${m}M` : `${m}M`;
}

/** Gives a button the squash-on-press feel for touch and mouse. */
export function pressable(btn: HTMLElement, onPress?: () => void): void {
  btn.addEventListener('pointerdown', () => {
    btn.classList.remove('pop');
    btn.classList.add('down');
    onPress?.();
  });
  const release = (): void => {
    if (!btn.classList.contains('down')) return;
    btn.classList.remove('down');
    replay(btn, 'pop');
  };
  const cancel = (): void => btn.classList.remove('down');
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', cancel);
  btn.addEventListener('pointercancel', cancel);
  btn.addEventListener('animationend', (e) => {
    if (e.animationName === 'btn-pop') btn.classList.remove('pop');
  });
}

let toastTimer = 0;

/** In-page sticker toast (used when Reddit's showToast isn't available). */
export function pageToast(text: string): void {
  let node = document.getElementById('page-toast');
  if (!node) {
    node = el('div', 'page-toast stk ink');
    node.id = 'page-toast';
    document.body.appendChild(node);
  }
  node.textContent = text;
  replay(node, 'show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node?.classList.remove('show'), 2400);
}
