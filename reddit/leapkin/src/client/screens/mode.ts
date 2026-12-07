// SWITCH MODE on the start screen. The title plays a little sticker gag: the
// logo squashes and wobbles, the current mode's word peels off the logo and
// flies away, and the new word slaps down with a puff. The page swaps its
// text and accent (body.drift) mid-peel.

import type { RunMode } from '../../shared/api';
import { puff } from '../fx';
import { MODE_WORD, otherMode, swapIcon } from '../modes';
import { sfx } from '../sfx';
import { $, pressable } from '../ui';

/** Resting tilt of each word sticker, in degrees (matches style.css). */
const TILT: Readonly<Record<RunMode, number>> = { hop: -4, drift: 4 };
const PEEL_MS = 380;
const SLAP_DELAY_MS = 150;
const SLAP_MS = 380;
/** When the page swaps its text: while the old word is mid-flight. */
const SWAP_AT_MS = 170;

let switching = false;

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setWord(mode: RunMode): void {
  const word = $('mode-word');
  $('mode-word-text').textContent = MODE_WORD[mode];
  word.classList.toggle('drift', mode === 'drift');
  $('mode-btn').setAttribute('aria-label', `Switch to ${MODE_WORD[otherMode(mode)].toLowerCase()} mode`);
}

/** The page accent and the title word, without animation (boot, reduced motion). */
export function setModeLook(mode: RunMode): void {
  document.body.classList.toggle('drift', mode === 'drift');
  setWord(mode);
}

export function bindModeSwitch(onSwitch: () => void): void {
  const btn = $('mode-btn');
  btn.prepend(swapIcon(2));
  pressable(btn, () => sfx.tap());
  btn.addEventListener('click', () => {
    if (!switching) onSwitch();
  });
}

export function isSwitching(): boolean {
  return switching;
}

function wobbleLogo(): void {
  const logo = document.querySelector<HTMLElement>('.brand .logo');
  logo?.animate(
    [
      { transform: 'none' },
      { transform: 'scale(1.1, 0.84)', offset: 0.18 },
      { transform: 'scale(0.94, 1.1) rotate(-2deg)', offset: 0.42 },
      { transform: 'scale(1.03, 0.97) rotate(1.5deg)', offset: 0.66 },
      { transform: 'scale(0.99, 1.01) rotate(-0.5deg)', offset: 0.84 },
      { transform: 'none' },
    ],
    { duration: 560, easing: 'ease-out' }
  );
}

/** A copy of the old word lifts at one corner, flies up and fades. */
function peelOff(word: HTMLElement, from: RunMode): void {
  const ghost = word.cloneNode(true);
  if (!(ghost instanceof HTMLElement)) return;
  ghost.removeAttribute('id');
  ghost.querySelector('[id]')?.removeAttribute('id');
  ghost.classList.add('peeling');
  ghost.style.left = `${word.offsetLeft}px`;
  ghost.style.top = `${word.offsetTop}px`;
  word.parentElement?.appendChild(ghost);
  const t = TILT[from];
  const away = ghost.animate(
    [
      { transform: `rotate(${t}deg)`, opacity: 1 },
      { transform: `translate(3px, -8px) rotate(${t - 12}deg) scale(1.06)`, opacity: 1, offset: 0.25 },
      { transform: `translate(34px, -78px) rotate(${t + 34}deg) scale(0.86)`, opacity: 0 },
    ],
    { duration: PEEL_MS, easing: 'cubic-bezier(.45,0,.85,.5)', fill: 'forwards' }
  );
  void away.finished.catch(() => undefined).then(() => ghost.remove());
}

/** The new word slaps down: oversized and tilted, squashes on impact, settles. */
function slapDown(word: HTMLElement, to: RunMode): Animation {
  const t = TILT[to];
  window.setTimeout(() => {
    sfx.slap();
    const r = word.getBoundingClientRect();
    puff(r.left + r.width / 2, r.bottom - 6, r.width, to === 'drift' ? ['#ffffff', '#7ef0b0', '#d8ffe9'] : undefined);
  }, SLAP_DELAY_MS + SLAP_MS * 0.5);
  return word.animate(
    [
      { transform: `scale(2.3) rotate(${t - 14}deg)`, opacity: 0 },
      { transform: `scale(2.3) rotate(${t - 14}deg)`, opacity: 1, offset: 0.01 },
      { transform: `scale(1.18, 0.78) rotate(${t + 2}deg)`, opacity: 1, offset: 0.5 },
      { transform: `scale(0.94, 1.08) rotate(${t - 1}deg)`, offset: 0.72 },
      { transform: `rotate(${t}deg)` },
    ],
    { duration: SLAP_MS, delay: SLAP_DELAY_MS, easing: 'cubic-bezier(.3,0,.6,1)', fill: 'backwards' }
  );
}

/**
 * Plays the title transition from `from` to `to`. `swap` repaints the page for
 * the new mode; it runs mid-transition (straight away with reduced motion).
 */
export async function playModeSwitch(from: RunMode, to: RunMode, swap: () => void): Promise<void> {
  if (switching) return;
  if (reducedMotion()) {
    setModeLook(to);
    swap();
    return;
  }
  switching = true;
  const word = $('mode-word');
  sfx.whoosh();
  wobbleLogo();
  peelOff(word, from);
  setWord(to);
  const slap = slapDown(word, to);
  window.setTimeout(() => {
    document.body.classList.toggle('drift', to === 'drift');
    swap();
  }, SWAP_AT_MS);
  await slap.finished.catch(() => undefined);
  switching = false;
}
