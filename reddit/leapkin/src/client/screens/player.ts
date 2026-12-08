// The player card: a small pop-up of someone's public stats, opened by
// tapping their row on a leaderboard (best run in each mode, streak, stickers,
// characters). It loads on open and never blocks the board behind it.

import type { CharacterId, PlayerStats, RunMode } from '../../shared/api';
import { api } from '../api';
import { bugIcon, stickyIcon } from '../modes';
import { sfx } from '../sfx';
import { charIcon } from '../sprites';
import { $, el } from '../ui';

/** Counts opens, so a slow answer for an earlier player is dropped. */
let seq = 0;
let bound = false;

const isOpen = (): boolean => !$('pc').hidden;

/** Closes the card (no-op when it is not open). */
export function closePlayerCard(): void {
  if (!isOpen()) return;
  seq++;
  $('pc').hidden = true;
}

function bind(): void {
  if (bound) return;
  bound = true;
  $('pc-close').addEventListener('click', () => {
    sfx.tap();
    closePlayerCard();
  });
  $('pc-backdrop').addEventListener('click', closePlayerCard);
  // Capture, so Escape closes the card before the sheet under it.
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !isOpen()) return;
      e.stopPropagation();
      closePlayerCard();
    },
    true
  );
}

function note(text: string, spin = false): void {
  const box = $('pc-body');
  box.replaceChildren();
  const p = el('p', 'pc-note');
  if (spin) {
    p.appendChild(el('span', 'gem-icon spin'));
    p.appendChild(el('br'));
  }
  p.appendChild(document.createTextNode(text));
  box.appendChild(p);
}

/** One stat tile: a label, an icon and the number (dimmed when there is nothing yet). */
function tile(label: string, icon: HTMLElement | null, value: string, unit: string, empty: boolean): HTMLElement {
  const box = el('div', `stk paper pc-tile${empty ? ' pc-none' : ''}`);
  box.appendChild(el('span', 'pc-k', label));
  const v = el('span', 'pc-v');
  if (icon) v.appendChild(icon);
  v.appendChild(el('span', '', value));
  box.appendChild(v);
  box.appendChild(el('span', 'pc-u', unit));
  return box;
}

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

function paintHead(name: string, character: CharacterId): void {
  $('pc-icon').replaceChildren(charIcon(character, 2));
  $('pc-name').textContent = name;
}

function paintStats(s: PlayerStats): void {
  paintHead(s.username, s.character);
  const grid = el('div', 'pc-grid');
  const best = (n: number): string => (n > 0 ? String(n) : '-');
  grid.append(
    tile('BEST HOP', el('span', 'gem-icon'), best(s.bestHop), plural(s.bestHop, 'GEM', 'GEMS'), s.bestHop <= 0),
    tile('BEST DRIFT', bugIcon(2), best(s.bestDrift), plural(s.bestDrift, 'BUG', 'BUGS'), s.bestDrift <= 0),
    tile('BEST BRAWL', stickyIcon(2), best(s.bestBrawl), plural(s.bestBrawl, 'STICKY', 'STICKIES'), s.bestBrawl <= 0),
    tile('STREAK', el('span', 'star-icon'), String(s.streak), `BEST ${s.longestStreak}`, s.streak <= 0),
    tile('STICKERS', el('span', 'book-icon'), String(s.stickers), plural(s.stickers, 'DAY', 'DAYS'), s.stickers <= 0),
    tile('CHARACTERS', null, `${s.unlocked}/${s.characters}`, 'UNLOCKED', false)
  );
  $('pc-body').replaceChildren(grid);
}

/** Opens the card for a board row and loads that player's stats. */
export function openPlayerCard(username: string, character: CharacterId, mode: RunMode): void {
  bind();
  const mine = ++seq;
  paintHead(username, character);
  note('FETCHING STATS', true);
  const box = $('pc');
  box.hidden = false;
  // Restart the pop-in each time.
  const card = $('pc-card');
  card.classList.remove('pc-in');
  void card.offsetWidth;
  card.classList.add('pc-in');
  api
    .player(username, mode)
    .then((s) => {
      if (mine === seq) paintStats(s);
    })
    .catch(() => {
      if (mine === seq) note("CAN'T LOAD STATS");
    });
}
