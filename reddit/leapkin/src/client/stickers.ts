// The sticker book: one sticker per day you finished a run on that day (any
// run, practice too, no score needed). Each sticker is the day's desk with its
// twist slapped on top, plus your best gems and stat for the day.

import type { StickerEntry } from '../shared/api';
import { dayInfo, goalValue } from '../shared/days';
import { el } from './ui';

export type StickerSize = 'big' | 'small';

/** A small twist icon (17 px art) as an <img>. */
export function twistIcon(twistId: string, className = 'twist-ico'): HTMLImageElement {
  const img = el('img', className);
  img.src = `/art/twists/${twistId}.png`;
  img.alt = '';
  img.width = 17;
  img.height = 17;
  return img;
}

/** A tilt that stays the same for a day, so the book doesn't shuffle. */
function tilt(day: number): number {
  return (((day * 37) % 9) - 4) * 1.2;
}

/** One sticker. `have` is null for a day you missed (or one still to come). */
export function stickerEl(day: number, have: StickerEntry | null, size: StickerSize, future = false): HTMLElement {
  const info = dayInfo(day);
  const box = el('div', `sticker ${size} ${have ? 'got' : future ? 'soon' : 'missed'}`);
  box.style.setProperty('--r', `${tilt(day)}deg`);
  const peel = el('div', have ? 'stk white peel' : 'peel');
  if (!future) {
    const desk = el('img', 'desk');
    desk.src = `/art/maps/${info.map}_thumb.png`;
    desk.alt = '';
    peel.appendChild(desk);
    peel.appendChild(twistIcon(info.twist.id, 'ico'));
  } else {
    peel.appendChild(el('span', 'q', '?'));
  }
  peel.appendChild(el('span', 'stk navy num', `#${day}`));
  box.appendChild(peel);
  if (size === 'big') {
    box.appendChild(el('span', 'lbl', future ? 'SOON' : info.twist.name.toUpperCase()));
    const bests = el('span', 'bests');
    if (have) {
      bests.appendChild(el('span', 'gem-icon'));
      bests.appendChild(el('span', '', String(have.gems)));
      bests.appendChild(twistIcon(info.twist.id));
      bests.appendChild(el('span', '', goalValue(info.twist.goal, have.goal)));
    } else {
      bests.textContent = future ? '' : 'MISSED';
    }
    bests.dataset.empty = have ? '' : '1';
    box.appendChild(bests);
  }
  return box;
}

/** Renders the whole book (day 1 to today, then a few blank slots) into `box`. */
export function paintBook(box: HTMLElement, stickers: StickerEntry[], today: number): void {
  box.replaceChildren();
  const byDay = new Map(stickers.map((s) => [s.day, s]));
  const last = Math.max(today, ...stickers.map((s) => s.day));
  const got = stickers.filter((s) => s.day >= 1 && s.day <= last).length;

  const head = el('div', 'book-head');
  const count = el('span', 'stk yellow book-count');
  count.appendChild(el('span', 'big', String(got)));
  count.appendChild(el('span', '', ` / ${last} DAYS`));
  head.appendChild(count);
  head.appendChild(
    el('p', 'book-note', "FINISH ANY RUN ON THE DAY (EVEN PRACTICE) TO EARN THAT DAY'S STICKER. NEW DESK AND TWIST DAILY.")
  );
  box.appendChild(head);

  const grid = el('div', 'book-grid');
  const slots = Math.max(6, Math.ceil((last + 1) / 3) * 3);
  for (let day = 1; day <= slots; day++) {
    const s = stickerEl(day, byDay.get(day) ?? null, 'big', day > last);
    s.style.setProperty('--i', String(day - 1));
    if (day === today) {
      s.classList.add('today');
      const b = s.querySelector<HTMLElement>('.bests');
      if (b && b.dataset.empty === '1') b.textContent = 'PLAY TO EARN';
    }
    grid.appendChild(s);
  }
  box.appendChild(grid);
}
