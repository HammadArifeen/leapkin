// The result card: score bounce, rank and movement, percentile, best today,
// streak, unlocks, the next-hazard teaser, Today/All-time boards, Share and
// Try again / Practice. Drift runs show bugs squashed and how long the car
// lasted instead of gems and the quest, with no sticker or hazard teaser;
// brawl runs the same with stickies peeled.

import type { CharacterId, FinishResponse, Goal, RunMode, RunResult } from '../../shared/api';
import { DRIFT_RUN_MS, isTimed, nextHazard, UNLIMITED_TRIES } from '../../shared/api';
import { goalText, goalValue } from '../../shared/days';
import { charInfo, confettiColors } from '../chars';
import { confetti } from '../fx';
import { MODE_WORD, homeIcon, setModeClass, timedLook } from '../modes';
import { sfx } from '../sfx';
import { Sprite } from '../sprites';
import { stickerEl, twistIcon } from '../stickers';
import { $, el, fmtClock, fmtTime, pressable, replay, wait } from '../ui';
import { invalidateBoards, mountBoard } from './board';

export type ResultKind = 'ranked' | 'practice' | 'offline' | 'unsubmitted' | 'saved';

export type ResultView = {
  kind: ResultKind;
  mode: RunMode;
  /** Gems (hop), bugs squashed (drift) or stickies peeled (brawl). */
  score: number;
  timeMs: number;
  day: number;
  finish: FinishResponse | null;
  bestToday: RunResult | null;
  streak: number;
  /** What the again button starts next. */
  nextRanked: boolean;
  triesLeft: number;
  loggedIn: boolean;
  character: CharacterId;
  subreddit: string | null;
  /** Show the board (false when offline). */
  boards: boolean;
  /** The day's stat for this run, what today's board ranks. */
  goal: number;
  goalDef: Goal;
  twistId: string;
  /** This run earned the day's sticker for the first time. */
  newSticker: boolean;
  /** Stickers in the book, counting a new one. */
  stickerCount: number;
  /** Drift and brawl: the run lasted the whole 3:00. */
  survived: boolean;
  /** A twist tried from the all-twists list: practice, nothing saved. */
  trial: boolean;
};

export type ResultHandlers = {
  again(): void;
  share(btn: HTMLButtonElement): void;
  menu(): void;
  login(): void;
  book(): void;
};

type HazardArt = { src: string; w: number; h: number; frames: number; sheet?: number; scale: number; desc: string };

const HAZARD_ART: Record<string, HazardArt> = {
  Logs: { src: 'hazards/ruler.png', w: 48, h: 8, frames: 1, scale: 1, desc: 'A RULER ROLLS ACROSS. HOP IT.' },
  Bombs: { src: 'hazards/bomb.png', w: 16, h: 16, frames: 4, scale: 3, desc: 'FUSE, FLASH, BOOM. HOP THE BLAST.' },
  Grenades: { src: 'hazards/grenade.png', w: 13, h: 13, frames: 1, scale: 3, desc: 'THEY BOUNCE IN AND BURST.' },
  Lasers: { src: 'hazards/tape.png', w: 16, h: 6, frames: 1, scale: 3, desc: 'CAUTION TAPE SNAPS ACROSS. HOP IT.' },
  Shooters: { src: 'hazards/shooter.png', w: 15, h: 15, frames: 1, scale: 3, desc: 'EDGE TURRETS FIRE PELLETS AT YOU.' },
  Splitters: { src: 'hazards/splitter.png', w: 13, h: 13, frames: 1, scale: 3, desc: 'GRENADES THAT POP INTO MORE.' },
  'Triple lasers': { src: 'hazards/tape.png', w: 16, h: 6, frames: 1, scale: 3, desc: 'THREE TAPES AT ONCE. TIME IT.' },
  'Smash balls': { src: 'hazards/bomb.png', w: 16, h: 16, frames: 1, sheet: 4, scale: 3, desc: 'HEAVY BALLS THAT SLAM ABOUT.' },
  Snipper: { src: 'hazards/snipper.png', w: 21, h: 14, frames: 2, scale: 2, desc: 'SCISSORS SNIP ALONG A DASHED LINE.' },
  Pushpin: { src: 'hazards/pushpin.png', w: 14, h: 16, frames: 1, sheet: 2, scale: 3, desc: 'DROPS IN, THEN HOPS AFTER YOU.' },
  Gloop: { src: 'hazards/gloop.png', w: 17, h: 14, frames: 3, scale: 2, desc: 'A GLUE BLOB. ITS PUDDLES SLOW YOU.' },
};

let unlockSprite: Sprite | null = null;
let unlockTimer = 0;
let countTimer = 0;
let handlers: ResultHandlers | null = null;

export function bindResult(h: ResultHandlers): void {
  handlers = h;
  const again = $('again-btn');
  pressable(again, () => sfx.tap());
  again.addEventListener('click', () => handlers?.again());
  const share = $('share-btn');
  pressable(share, () => sfx.tap());
  share.addEventListener('click', () => {
    if (share instanceof HTMLButtonElement) handlers?.share(share);
  });
  const chars = $('char-btn');
  pressable(chars, () => sfx.tap());
  chars.addEventListener('click', () => handlers?.menu());
  $('res-login').addEventListener('click', () => handlers?.login());
  const sticker = $('res-sticker');
  pressable(sticker, () => sfx.tap());
  sticker.addEventListener('click', () => handlers?.book());
}

function chip(color: string, k: string, v: string | HTMLElement[], i: number): HTMLElement {
  const c = el('div', `stk ${color} chip`);
  c.style.setProperty('--i', String(i));
  c.appendChild(el('span', 'k', k));
  const val = el('span', 'v');
  if (typeof v === 'string') val.textContent = v;
  else val.append(...v);
  c.appendChild(val);
  return c;
}

function paintChips(v: ResultView): void {
  const box = $('res-chips');
  box.replaceChildren();
  const chips: HTMLElement[] = [];
  const f = v.finish;
  if (v.kind === 'ranked' && f && f.rank !== null) {
    const parts: HTMLElement[] = [el('span', '', `#${f.rank}`)];
    if (f.prevRank === null) parts.push(el('span', 'move up', 'NEW'));
    else if (f.prevRank > f.rank) parts.push(el('span', 'move up', `▲${f.prevRank - f.rank}`));
    else if (f.prevRank < f.rank) parts.push(el('span', 'move down', `▼${f.rank - f.prevRank}`));
    chips.push(chip('yellow', 'TODAY', parts, chips.length));
    if (f.percentile !== null) chips.push(chip('white', 'BEAT', `${Math.round(f.percentile)}%`, chips.length));
  } else if (v.kind === 'practice') {
    chips.push(chip('paper', 'PRACTICE', 'UNRANKED', chips.length));
  } else if (v.kind === 'offline') {
    chips.push(chip('paper', v.trial ? 'TWIST TRIAL' : 'OFFLINE', v.trial ? 'NOT SAVED' : 'UNRANKED', chips.length));
  } else if (v.kind === 'unsubmitted') {
    chips.push(chip('paper', 'NOT SAVED', 'NO RANK', chips.length));
  } else if (v.kind === 'saved') {
    chips.push(chip('yellow', 'RANKED', 'SAVED', chips.length));
  }
  if (v.bestToday && v.kind !== 'offline') {
    const look = timedLook(v.mode);
    const best = look
      ? [look.scoreIcon(2), el('span', '', String(v.bestToday.score))]
      : [twistIcon(v.twistId), el('span', '', goalValue(v.goalDef, v.bestToday.goal ?? 0))];
    chips.push(chip('white', 'BEST', best, chips.length));
  }
  if (v.loggedIn && v.kind !== 'offline') {
    const star = el('span', 'star-icon');
    chips.push(chip('navy', 'STREAK', [star, el('span', '', String(v.streak))], chips.length));
  }
  box.append(...chips);
}

/** The day's stat under the gem count (what today's board ranks); for drift and brawl, how long the run lasted. */
function paintGoal(v: ResultView): void {
  const box = $('res-goal');
  const look = timedLook(v.mode);
  setModeClass(box, v.mode);
  if (look) {
    const lasted = v.survived ? `${fmtClock(DRIFT_RUN_MS)}!` : fmtClock(v.timeMs);
    box.replaceChildren(look.cardIcon(2), el('span', 'label', v.survived ? 'SURVIVED' : 'LASTED'), el('span', 'v', lasted));
  } else {
    box.replaceChildren(twistIcon(v.twistId), el('span', 'label', v.trial ? 'QUEST' : 'BOARD'), el('span', 'v', goalText(v.goalDef, v.goal)));
  }
  box.classList.remove('slap');
  box.style.visibility = 'hidden';
}

function paintSticker(v: ResultView): void {
  const box = $('res-sticker');
  box.hidden = !v.newSticker || isTimed(v.mode);
  if (box.hidden) return;
  box.replaceChildren();
  box.appendChild(stickerEl(v.day, { day: v.day, gems: v.score, goal: v.goal }, 'small'));
  const txt = el('div', 'txt');
  txt.appendChild(el('span', 'k', 'NEW STICKER!'));
  txt.appendChild(el('span', 'v', `DAY #${v.day}`));
  txt.appendChild(el('span', 'd', `${v.stickerCount} IN YOUR BOOK • TAP TO OPEN`));
  box.appendChild(txt);
  box.classList.remove('slap');
  box.style.visibility = 'hidden';
}

async function slap(node: HTMLElement): Promise<void> {
  node.style.visibility = '';
  replay(node, 'slap');
  // Drop the class when done, or a press (which swaps in btn-pop) would replay it.
  window.setTimeout(() => node.classList.remove('slap'), 460);
  await wait(260);
}

function paintUnlock(v: ResultView): void {
  const box = $('res-unlock');
  window.clearInterval(unlockTimer);
  unlockSprite?.stop();
  unlockSprite = null;
  const id = v.finish?.newUnlocks[0];
  if (!id) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.replaceChildren();
  const sprite = new Sprite(id, 3);
  unlockSprite = sprite;
  const txt = el('div', 'txt');
  txt.appendChild(el('span', 'k', v.finish && v.finish.newUnlocks.length > 1 ? 'NEW PALS UNLOCKED!' : 'NEW PAL UNLOCKED!'));
  const name = el('span', 'v wave');
  const names = (v.finish?.newUnlocks ?? []).map((c) => charInfo(c).name.toUpperCase()).join(' + ');
  [...names].forEach((ch, i) => {
    const s = el('span', '', ch);
    s.style.setProperty('--i', String(i));
    name.appendChild(s);
  });
  txt.appendChild(name);
  txt.appendChild(el('span', 'k', 'PICK THEM ON THE MENU'));
  box.append(sprite.el, txt);
  sprite.idle();
}

function celebrateUnlock(id: CharacterId): void {
  const sprite = unlockSprite;
  if (!sprite) return;
  sfx.unlock();
  const r = sprite.el.getBoundingClientRect();
  confetti(r.left + r.width / 2, r.top + r.height / 2, confettiColors(id), 70, 1.1);
  const loop = (): void => {
    void sprite.picked().then(() => sprite.idle());
  };
  loop();
  unlockTimer = window.setInterval(loop, 3200);
}

/** The smash ball has no sheet of its own: a small pixel sticker ball. */
function smashBall(scale: number): HTMLCanvasElement {
  const n = 13;
  const c = el('canvas');
  c.width = n;
  c.height = n;
  c.style.width = `${n * scale}px`;
  c.style.height = `${n * scale}px`;
  const g = c.getContext('2d');
  if (!g) return c;
  const r = 5.6;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x + 0.5 - 6, y + 0.5 - 6);
      const ds = Math.hypot(x - 0.5 - 6, y - 0.5 - 6);
      let col = '';
      if (d <= r - 2) col = x + y < 9 ? '#ff8a7a' : '#f2473f';
      else if (d <= r - 1) col = '#2a1d0e';
      else if (d <= r) col = '#ffffff';
      else if (ds <= r) col = 'rgba(42,29,14,0.3)';
      if (x === 4 && y === 4) col = '#ffffff';
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

function hazardSprite(name: string): HTMLElement {
  const art = HAZARD_ART[name];
  const box = el('div', 'haz');
  if (name === 'Smash balls') {
    box.appendChild(smashBall(3));
    return box;
  }
  if (!art) {
    box.appendChild(el('span', 'star-icon'));
    return box;
  }
  const count = name === 'Triple lasers' ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const d = el('div');
    d.style.width = `${art.w * art.scale}px`;
    d.style.height = `${art.h * art.scale}px`;
    d.style.backgroundImage = `url(/art/${art.src})`;
    if (name === 'Lasers' || name === 'Triple lasers') {
      d.style.backgroundSize = `${8 * art.scale}px ${6 * art.scale}px`;
      d.style.backgroundRepeat = 'repeat-x';
      d.style.marginTop = i > 0 ? '3px' : '0';
    } else if (name === 'Logs') {
      d.style.width = '48px';
      d.style.height = '16px';
      d.style.backgroundSize = '512px 16px';
    } else {
      d.style.backgroundSize = `${art.w * (art.sheet ?? art.frames) * art.scale}px ${art.h * art.scale}px`;
      if (art.frames > 1) {
        d.animate([{ backgroundPosition: '0 0' }, { backgroundPosition: `${-art.w * art.frames * art.scale}px 0` }], {
          duration: 260 * art.frames,
          iterations: Infinity,
          easing: `steps(${art.frames})`,
        });
      }
    }
    box.appendChild(d);
  }
  return box;
}

function paintTeaser(score: number, mode: RunMode): void {
  const box = $('res-teaser');
  box.replaceChildren();
  // Hazards are hop's; drift and brawl have nothing to tease.
  box.hidden = isTimed(mode);
  if (box.hidden) return;
  const next = nextHazard(score);
  const txt = el('div', 'txt');
  if (!next) {
    box.appendChild(hazardSprite(''));
    txt.appendChild(el('span', 'k', 'YOU MET EVERY HAZARD'));
    txt.appendChild(el('span', 'v', 'LEGEND STATUS'));
    txt.appendChild(el('span', 'd', 'NOTHING NEW PAST 85. JUST GLORY.'));
  } else {
    box.appendChild(hazardSprite(next.name));
    txt.appendChild(el('span', 'k', `NEXT AT ${next.gems} GEMS`));
    txt.appendChild(el('span', 'v', next.name.toUpperCase()));
    const desc = HAZARD_ART[next.name]?.desc;
    if (desc) txt.appendChild(el('span', 'd', desc));
  }
  box.appendChild(txt);
}

function paintActions(v: ResultView): void {
  const label = $('again-label');
  const btn = $('again-btn');
  btn.classList.remove('busy');
  if (v.nextRanked) {
    label.replaceChildren(document.createTextNode('TRY AGAIN'));
    const sub = el(
      'span',
      'sub',
      v.triesLeft >= UNLIMITED_TRIES ? 'UNLIMITED TRIES' : `${v.triesLeft} ${v.triesLeft === 1 ? 'TRY' : 'TRIES'} LEFT TODAY`
    );
    label.appendChild(sub);
  } else {
    label.replaceChildren(
      document.createTextNode(v.trial ? 'TRY AGAIN' : v.loggedIn || v.kind === 'offline' ? 'PRACTICE' : 'PLAY AGAIN')
    );
    if (v.trial) label.appendChild(el('span', 'sub', 'SAME TWIST'));
    if (v.loggedIn && v.kind !== 'offline') label.appendChild(el('span', 'sub', 'RANKED TRIES USED'));
  }
  const share = $('share-btn');
  share.hidden = !v.loggedIn || v.kind === 'offline';
  share.textContent = 'SHARE';
  share.classList.remove('busy');
  $('res-login').hidden = v.loggedIn || v.kind === 'offline';
  const icon = $('char-btn-icon');
  if (icon.childElementCount === 0) icon.appendChild(homeIcon(2));
  if (isTimed(v.mode)) {
    const word = MODE_WORD[v.mode];
    $('res-follow').textContent = v.subreddit
      ? `FOLLOW R/${v.subreddit.toUpperCase()} FOR TOMORROW'S ${word}`
      : `NEW ${word} TRIES EVERY DAY AT 00:00 UTC`;
    return;
  }
  $('res-follow').textContent = v.subreddit
    ? `FOLLOW R/${v.subreddit.toUpperCase()} FOR TOMORROW'S HOP`
    : 'A NEW HOP DROPS EVERY DAY AT 00:00 UTC';
}

/** The head tag, e.g. `DAILY #3 • RANKED` or `DRIFT #3 • PRACTICE`. */
function kindTag(v: ResultView): string {
  const ranked = v.kind === 'ranked' || v.kind === 'saved' || v.kind === 'unsubmitted';
  const what = isTimed(v.mode) ? MODE_WORD[v.mode] : 'DAILY';
  if (v.trial) return 'TWIST TRIAL \u2022 PRACTICE';
  if (v.kind === 'offline') return isTimed(v.mode) ? `OFFLINE ${MODE_WORD[v.mode]}` : 'OFFLINE ROUND';
  return `${what} #${v.day} • ${ranked ? 'RANKED' : 'PRACTICE'}`;
}

/** The big number's icon (spinning gem, a bug or a sticky) and the line under it. */
function paintScoreHead(v: ResultView): void {
  const look = timedLook(v.mode);
  $('res-gem').hidden = look !== null;
  const bug = $('res-bug');
  bug.hidden = !look;
  if (look && bug.dataset.mode !== v.mode) {
    bug.replaceChildren(look.scoreIcon(5));
    bug.dataset.mode = v.mode;
  }
  $('res-score-label').textContent = look
    ? `${v.score === 1 ? look.thing : look.things} ${look.did}`
    : `${v.score === 1 ? 'GEM' : 'GEMS'} IN ${fmtTime(v.timeMs)}`;
}

async function countUp(score: number): Promise<void> {
  const node = $('res-score');
  window.clearInterval(countTimer);
  node.textContent = '0';
  if (score <= 0) {
    replay(node, 'bounce');
    return;
  }
  const steps = Math.min(score, 30);
  const stepMs = Math.max(28, Math.min(60, 900 / steps));
  let i = 0;
  await new Promise<void>((resolve) => {
    countTimer = window.setInterval(() => {
      i++;
      node.textContent = String(Math.round((score * i) / steps));
      sfx.tick(i);
      if (i >= steps) {
        window.clearInterval(countTimer);
        resolve();
      }
    }, stepMs);
  });
  replay(node, 'bounce');
  sfx.score();
}

export async function showResult(v: ResultView): Promise<void> {
  const screen = $('result');
  screen.hidden = false;
  replay($('result-card'), 'card');
  $('card-scroll').scrollTop = 0;
  $('res-kind').textContent = kindTag(v);
  paintScoreHead(v);
  paintGoal(v);
  paintChips(v);
  paintSticker(v);
  paintUnlock(v);
  paintTeaser(v.score, v.mode);
  paintActions(v);
  invalidateBoards();
  const boardBox = $('res-board');
  boardBox.hidden = !v.boards;
  if (v.boards) mountBoard(boardBox, 'today', v.mode);

  await wait(380);
  await countUp(v.score);
  const r = $('res-score').getBoundingClientRect();
  if (v.score > 0) confetti(r.left + r.width / 2, r.top + r.height / 2, confettiColors(v.character), Math.min(90, 24 + v.score * 2), 1);
  await wait(160);
  await slap($('res-goal'));
  const look = timedLook(v.mode);
  if (v.goal > 0 || (look && v.survived)) sfx.score();
  if (look && v.survived) {
    const gr = $('res-goal').getBoundingClientRect();
    confetti(gr.left + gr.width / 2, gr.top + gr.height / 2, look.confetti, 60, 1);
  }
  if (v.newSticker && !look) {
    await wait(350);
    const box = $('res-sticker');
    await slap(box);
    sfx.unlock();
    const sr = box.getBoundingClientRect();
    confetti(sr.left + 40, sr.top + sr.height / 2, ['#ff5fa2', '#ffc93c', '#7ef0b0', '#ffffff'], 50, 0.9);
  }
  const unlocked = v.finish?.newUnlocks[0];
  if (unlocked) {
    await wait(700);
    celebrateUnlock(unlocked);
  }
}

export function hideResult(): void {
  $('result').hidden = true;
  window.clearInterval(unlockTimer);
  window.clearInterval(countTimer);
  unlockSprite?.stop();
}

export function resultVisible(): boolean {
  return !$('result').hidden;
}
