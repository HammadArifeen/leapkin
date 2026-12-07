// Start screen chrome around the character select: day tag, streak, today's
// twist (or drift's card), top 3, tries, and the loading bar that turns into START.

import type { CharacterId, Goal, LeaderboardEntry, MapId, RunMode, RunResult } from '../../shared/api';
import { MAX_RANKED_TRIES, UNLIMITED_TRIES } from '../../shared/api';
import { goalValue, MAP_NAMES } from '../../shared/days';
import { DRIFT_TEXT, bugIcon, carIcon } from '../modes';
import { sfx } from '../sfx';
import { charIcon } from '../sprites';
import { twistIcon } from '../stickers';
import { $, el, fmtClock, fmtDate, pressable, replay, untilTomorrow } from '../ui';

/** Which kind of run the big button starts. */
export type StartMode = 'ranked' | 'no_tries' | 'anon' | 'past' | 'offline';

export type StartView = {
  day: number;
  dateUtc: string;
  twistId: string;
  twistName: string;
  twistDesc: string;
  /** The day's desk (map). */
  map: MapId;
  /** The day's stat, which today's board ranks. */
  goal: Goal;
  /** Stickers collected, or null to hide the book button (logged out/offline). */
  stickers: number | null;
  streak: number;
  triesLeft: number;
  mode: StartMode;
  /** Real top 3, or null to show the offline house scores. */
  top3: LeaderboardEntry[] | null;
  /** True until /api/init has answered (tries, board and buttons wait). */
  pending: boolean;
  /** The game the buttons start; `triesLeft` and `top3` are this mode's. */
  runMode: RunMode;
  /** The viewer's best run today in this mode (shown for drift). */
  best: RunResult | null;
};

const HOUSE: { name: string; character: CharacterId; score: number }[] = [
  { name: 'PUFF (HOUSE)', character: 'puff', score: 30 },
  { name: 'VOLT (HOUSE)', character: 'volt', score: 20 },
  { name: 'MOCHI (HOUSE)', character: 'mochi', score: 10 },
];

/** Offline drift "scores": bugs and how long the car lasted. */
const HOUSE_DRIFT: { name: string; character: CharacterId; score: number; timeMs: number }[] = [
  { name: 'PUFF (HOUSE)', character: 'puff', score: 40, timeMs: 180_000 },
  { name: 'VOLT (HOUSE)', character: 'volt', score: 25, timeMs: 132_000 },
  { name: 'MOCHI (HOUSE)', character: 'mochi', score: 12, timeMs: 75_000 },
];

let shown = 0;
let target = 0;
let label = 'LOADING';
let raf = 0;
let ready = false;

/** Point an <img> at `src`, only when it changes (so it doesn't reload). */
function setSrc(id: string, src: string): void {
  const img = $(id) as HTMLImageElement;
  if (img.getAttribute('src') !== src) img.setAttribute('src', src);
}

/** The card under the logo: today's twist and desk, or what drift is about. */
function paintCard(v: StartView): void {
  const drift = v.runMode === 'drift';
  const car = $('twist-car');
  if (drift && car.childElementCount === 0) car.appendChild(carIcon(2));
  car.hidden = !drift;
  $('twist-icon').hidden = drift;
  $('twist-desk').hidden = drift;
  if (drift) {
    $('twist-k').textContent = DRIFT_TEXT.label;
    $('twist-name').textContent = DRIFT_TEXT.name;
    $('twist-desc').textContent = DRIFT_TEXT.desc;
    $('twist-map').textContent = DRIFT_TEXT.aside;
    return;
  }
  $('twist-k').textContent = v.mode === 'past' ? 'THAT DAY' : 'TODAY';
  $('twist-name').textContent = v.twistName.toUpperCase();
  $('twist-desc').textContent = v.twistDesc;
  $('twist-map').textContent = `ON THE ${MAP_NAMES[v.map].toUpperCase()}`;
  setSrc('twist-icon', `/art/twists/${v.twistId}.png`);
  setSrc('twist-desk', `/art/maps/${v.map}_thumb.png`);
}

function top3Title(v: StartView): string {
  if (v.runMode === 'drift') return v.mode === 'past' ? 'FINAL: TOP DRIFTERS' : "TODAY'S TOP DRIFTERS";
  return `${v.mode === 'past' ? 'FINAL' : 'TODAY'}: ${v.goal.name.toUpperCase()}`;
}

function top3How(v: StartView): string {
  return v.runMode === 'drift' ? DRIFT_TEXT.how : v.goal.how.toUpperCase();
}

export function paintStart(v: StartView): void {
  $('day-kind').textContent = v.mode === 'past' ? 'DAY' : 'DAILY';
  $('day-num').textContent = `#${v.day}`;
  $('day-date').textContent = fmtDate(v.dateUtc);
  $('streak-num').textContent = String(v.streak);
  $('streak-tag').classList.toggle('zero', v.streak <= 0);
  $('streak-tag').title = `${v.streak}-day streak`;
  // Logged out or offline there is no streak to show; keep the space so the logo stays centred.
  $('streak-tag').style.visibility = v.mode === 'anon' || v.mode === 'offline' ? 'hidden' : '';
  paintCard(v);
  // The page wears the day's desk pattern too.
  document.body.style.backgroundImage = `url('/art/maps/${v.map}_board.png')`;

  const book = $('book-btn');
  book.hidden = v.stickers === null;
  $('book-num').textContent = String(v.stickers ?? 0);

  if (v.pending) {
    $('top3-title').textContent = top3Title(v);
    $('top3-how').textContent = top3How(v);
    $('top3-list').replaceChildren(
      el('li', 'empty-note', v.runMode === 'drift' ? "FETCHING TODAY'S DRIFTERS..." : "FETCHING TODAY'S HOPPERS...")
    );
    $('tries').replaceChildren();
    return;
  }
  if (v.runMode === 'drift') paintDriftTop3(v);
  else paintTop3(v);
  paintTries(v);
  paintButtons(v);
}

/** Drift's top 3: bugs squashed, and how long each car lasted. */
function paintDriftTop3(v: StartView): void {
  const list = $('top3-list');
  list.replaceChildren();
  const offline = v.top3 === null;
  $('top3-title').textContent = offline ? 'HOUSE SCORES (OFFLINE)' : top3Title(v);
  $('top3-how').textContent = top3How(v);
  const rows = v.top3 ?? HOUSE_DRIFT.map((h, i) => ({ ...h, rank: i + 1, username: h.name }));
  if (rows.length === 0) {
    list.appendChild(el('li', 'empty-note', 'NO DRIFTS YET TODAY. GRAB THE FIRST SPOT!'));
    return;
  }
  const medal = ['yellow', 'white', 'pink'];
  rows.slice(0, 3).forEach((r, i) => {
    const li = el('li');
    li.appendChild(el('span', `stk ${medal[i] ?? 'white'} medal`, String(r.rank)));
    li.appendChild(charIcon(r.character, 1));
    li.appendChild(el('span', 'name', r.username));
    li.appendChild(el('span', 'sub-gems', fmtClock(r.timeMs)));
    const stat = el('span', 'gems stat');
    stat.append(bugIcon(2), el('span', '', String(r.score)));
    li.appendChild(stat);
    list.appendChild(li);
  });
}

function paintTop3(v: StartView): void {
  const list = $('top3-list');
  list.replaceChildren();
  // Today's board ranks the day's stat; offline there is only gems.
  const byGoal = v.top3 !== null;
  $('top3-title').textContent = !byGoal
    ? 'HOUSE SCORES (OFFLINE)'
    : `${v.mode === 'past' ? 'FINAL' : 'TODAY'}: ${v.goal.name.toUpperCase()}`;
  $('top3-how').textContent = byGoal ? v.goal.how.toUpperCase() : '';
  type Row = { rank: number; username: string; score: number; goal: number; character: CharacterId };
  const rows: Row[] = v.top3
    ? v.top3.map((e) => ({ rank: e.rank, username: e.username, score: e.score, goal: e.goal ?? 0, character: e.character }))
    : HOUSE.map((h, i) => ({ rank: i + 1, username: h.name, score: h.score, goal: 0, character: h.character }));
  if (rows.length === 0) {
    list.appendChild(el('li', 'empty-note', 'NO HOPS YET TODAY. GRAB THE FIRST SPOT!'));
    return;
  }
  const medal = ['yellow', 'white', 'pink'];
  rows.slice(0, 3).forEach((r, i) => {
    const li = el('li');
    li.appendChild(el('span', `stk ${medal[i] ?? 'white'} medal`, String(r.rank)));
    li.appendChild(charIcon(r.character, 1));
    li.appendChild(el('span', 'name', r.username));
    if (byGoal) {
      li.appendChild(el('span', 'sub-gems', `${r.score}`));
      li.lastElementChild?.prepend(el('span', 'gem-mini'));
      const stat = el('span', 'gems stat');
      stat.appendChild(twistIcon(v.twistId));
      stat.appendChild(el('span', '', goalValue(v.goal, r.goal)));
      li.appendChild(stat);
    } else {
      const gems = el('span', 'gems');
      gems.appendChild(el('span', 'gem-icon'));
      gems.appendChild(el('span', '', String(r.score)));
      li.appendChild(gems);
    }
    list.appendChild(li);
  });
}

function paintTries(v: StartView): void {
  const box = $('tries');
  box.replaceChildren();
  if (v.mode === 'ranked' && v.triesLeft >= UNLIMITED_TRIES) {
    box.appendChild(el('span', '', 'TRIES'));
    box.appendChild(el('span', 'unlimited', 'UNLIMITED'));
    return;
  }
  if (v.mode === 'ranked' || v.mode === 'no_tries') {
    box.appendChild(el('span', '', 'TRIES'));
    const pips = el('span', 'pips');
    for (let i = 0; i < MAX_RANKED_TRIES; i++) {
      pips.appendChild(el('span', `gem-icon pip${i < v.triesLeft ? '' : ' used'}`));
    }
    box.appendChild(pips);
    const best = v.runMode === 'drift' ? v.best : null;
    // Drift also shows its best here, so the reset note gets shorter to fit.
    if (v.mode === 'no_tries') box.appendChild(el('span', '', `${best ? 'NEW IN' : 'NEW TRIES IN'} ${untilTomorrow()}`));
    if (best) paintDriftBest(box, best);
    return;
  }
  const text: Record<Exclude<StartMode, 'ranked' | 'no_tries'>, string> = {
    anon: 'PRACTICE • LOG IN TO GET RANKED',
    past: 'THIS DAY IS OVER • PRACTICE ONLY',
    offline: "OFFLINE • PRACTICE ROUNDS DON'T COUNT",
  };
  box.appendChild(el('span', '', text[v.mode]));
}

/** Drift's best today, after the tries: bugs, then how long it lasted. */
function paintDriftBest(box: HTMLElement, best: RunResult): void {
  const tag = el('span', 'best');
  tag.append(el('span', '', 'BEST'), bugIcon(2), el('span', 'v', String(best.score)), el('span', '', fmtClock(best.timeMs)));
  box.appendChild(tag);
}

function paintButtons(v: StartView): void {
  const startLabel = $('start-label');
  startLabel.textContent = v.mode === 'ranked' ? 'START' : v.mode === 'anon' || v.mode === 'offline' ? 'PLAY' : 'PRACTICE';
  $('practice-btn').hidden = v.mode !== 'ranked';
  $('practice-btn').textContent = 'WARM UP (PRACTICE)';
  $('login-btn').hidden = v.mode !== 'anon';
  $('login-btn').textContent = 'LOG IN TO RANK';
}

/** Sets the past-day link (opens today's post). */
export function setTodayLink(text: string | null): void {
  const btn = $('login-btn');
  if (text === null) return;
  btn.hidden = false;
  btn.textContent = text;
}

// ------------------------------------------------------------ progress bar

function animate(): void {
  const fill = $('load-fill');
  const lbl = $('load-label');
  shown += Math.max(0.002, (target - shown) * 0.12);
  if (shown > target) shown = target;
  fill.style.width = `${(shown * 100).toFixed(2)}%`;
  lbl.textContent = label === 'LOADING' ? `LOADING ${Math.floor(shown * 100)}%` : label;
  raf = shown < target ? requestAnimationFrame(animate) : 0;
  if (ready && shown >= 0.999) revealStart();
}

export function setLoadProgress(fraction: number, text: string): void {
  target = Math.max(target, Math.min(1, fraction));
  label = text;
  if (!raf) raf = requestAnimationFrame(animate);
}

export function setLoadError(text: string): void {
  label = text;
  $('load-label').textContent = text;
}

/** Godot said `ready`: finish the bar, then pop the START button in. */
export function markReady(): void {
  ready = true;
  target = 1;
  if (!raf) raf = requestAnimationFrame(animate);
  // Don't depend on animation frames (paused in background tabs/webviews).
  window.setTimeout(revealStart, document.hidden ? 0 : 900);
}

let revealed = false;

function revealStart(): void {
  if (revealed) return;
  revealed = true;
  cancelAnimationFrame(raf);
  raf = 0;
  $('loadbar').hidden = true;
  const btn = $('start-btn');
  btn.hidden = false;
  replay(btn, 'appear');
  // Drop `appear` once it has played: pressing the button stops the idle
  // pulse, and a leftover `appear` would replay its squashed first frame,
  // shrinking the button out from under the finger (the tap never clicks).
  window.setTimeout(() => {
    btn.classList.remove('appear');
    btn.classList.add('idle-pulse');
  }, 600);
}

export function isStartRevealed(): boolean {
  return revealed;
}

export function setStartBusy(busy: boolean, text?: string): void {
  const btn = $('start-btn');
  btn.classList.toggle('busy', busy);
  if (text) $('start-label').textContent = text;
}

export function bindStartButtons(handlers: {
  start(): void;
  practice(): void;
  login(): void;
  board(): void;
  book(): void;
}): void {
  const start = $('start-btn');
  pressable(start, () => sfx.tap());
  start.addEventListener('click', handlers.start);
  const practice = $('practice-btn');
  practice.addEventListener('click', handlers.practice);
  $('login-btn').addEventListener('click', handlers.login);
  const board = $('board-btn');
  pressable(board, () => sfx.tap());
  board.addEventListener('click', handlers.board);
  const book = $('book-btn');
  pressable(book, () => sfx.tap());
  book.addEventListener('click', handlers.book);
}

// ------------------------------------------------------------- decorations

/** Sticker hazards floating on the paper either side of the column (wide screens). */
export function paintDeco(): void {
  const deco = $('deco');
  if (deco.childElementCount > 0) return;
  type Deco = { src: string; w: number; h: number; frames: number; sheet?: number; x: string; y: string; s: number; d: number };
  const items: Deco[] = [
    { src: 'hazards/gem.png', w: 10, h: 10, frames: 4, x: '9%', y: '16%', s: 6, d: 0 },
    { src: 'hazards/bomb.png', w: 16, h: 16, frames: 4, x: '16%', y: '46%', s: 5, d: 0.6 },
    { src: 'hazards/grenade.png', w: 13, h: 13, frames: 1, x: '6%', y: '72%', s: 5, d: 1.2 },
    { src: 'fx/star.png', w: 14, h: 14, frames: 1, x: '20%', y: '84%', s: 4, d: 0.3 },
    { src: 'hazards/snipper.png', w: 21, h: 14, frames: 2, x: '82%', y: '18%', s: 5, d: 0.9 },
    { src: 'hazards/pushpin.png', w: 14, h: 16, frames: 1, sheet: 2, x: '90%', y: '44%', s: 5, d: 1.5 },
    { src: 'hazards/gloop.png', w: 17, h: 14, frames: 3, x: '80%', y: '70%', s: 5, d: 0.2 },
    { src: 'hazards/gem.png', w: 10, h: 10, frames: 4, x: '91%', y: '86%', s: 4, d: 1.1 },
  ];
  for (const it of items) {
    const d = el('div');
    d.style.left = it.x;
    d.style.top = it.y;
    d.style.width = `${it.w * it.s}px`;
    d.style.height = `${it.h * it.s}px`;
    d.style.backgroundImage = `url(/art/${it.src})`;
    d.style.backgroundSize = `${it.w * (it.sheet ?? it.frames) * it.s}px ${it.h * it.s}px`;
    d.style.animationDelay = `${-it.d}s`;
    if (it.frames > 1) {
      d.animate(
        [{ backgroundPosition: '0 0' }, { backgroundPosition: `${-it.w * it.frames * it.s}px 0` }],
        { duration: 220 * it.frames, iterations: Infinity, easing: `steps(${it.frames})`, delay: -it.d * 1000 }
      );
    }
    deco.appendChild(d);
  }
}
