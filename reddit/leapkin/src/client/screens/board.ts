// Today / All-time leaderboard (used on the result card and in the sheet),
// for any mode: hop ranks the day's stat (today) or gems (all-time); drift
// ranks bugs squashed, then the longer run; brawl the same with stickies.

import type { Goal, LeaderboardEntry, LeaderboardResponse, LeaderboardScope, RunMode } from '../../shared/api';
import { DRIFT_RUN_MS } from '../../shared/api';
import { goalValue } from '../../shared/days';
import { api } from '../api';
import { timedLook, type TimedLook } from '../modes';
import { sfx } from '../sfx';
import { charIcon } from '../sprites';
import { twistIcon } from '../stickers';
import { el, fmtClock, fmtTime, pressable } from '../ui';
import { openPlayerCard } from './player';

type Cache = { at: number; data: LeaderboardResponse };

const cache = new Map<string, Cache>();
const CACHE_MS = 20_000;

let offline = false;
let myName: string | null = null;
/** The post day's stat, which the Today board ranks. */
let goal: Goal | null = null;
let twistId = '';

export function configureBoards(opts: { offline: boolean; username: string | null; goal: Goal; twistId: string }): void {
  offline = opts.offline;
  myName = opts.username;
  goal = opts.goal;
  twistId = opts.twistId;
}

/** Forget cached boards (after a finished run). */
export function invalidateBoards(): void {
  cache.clear();
}

async function load(scope: LeaderboardScope, mode: RunMode): Promise<LeaderboardResponse> {
  const key = `${mode}:${scope}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const data = await api.leaderboard(scope, mode);
  cache.set(key, { at: Date.now(), data });
  return data;
}

/** Drift and brawl rows: the score on the right, how long the run lasted underneath the name. */
function timedRow(
  li: HTMLLIElement,
  e: LeaderboardEntry,
  scope: LeaderboardScope,
  me: boolean,
  look: TimedLook
): HTMLLIElement {
  const who = el('div', 'who');
  who.appendChild(el('span', 'name', e.username));
  const lasted = e.timeMs >= DRIFT_RUN_MS ? `SURVIVED ${fmtClock(DRIFT_RUN_MS)}` : `LASTED ${fmtClock(e.timeMs)}`;
  const meta = scope === 'all' && e.day ? `DAY #${e.day} • ${lasted}` : lasted;
  who.appendChild(el('span', 'meta', me ? `YOU • ${meta}` : meta));
  li.appendChild(who);
  const val = el('span', 'gems stat');
  val.append(look.scoreIcon(2), el('span', '', String(e.score)));
  li.appendChild(val);
  return li;
}

/** Makes a player's row open their stats card (tap, Enter or Space). */
function tappable(li: HTMLLIElement, e: LeaderboardEntry, mode: RunMode): void {
  li.classList.add('pc-tap');
  li.tabIndex = 0;
  li.setAttribute('role', 'button');
  li.setAttribute('aria-label', `${e.username}: see stats`);
  const open = (): void => {
    sfx.tap();
    openPlayerCard(e.username, e.character, mode);
  };
  li.addEventListener('click', open);
  li.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    open();
  });
}

function row(e: LeaderboardEntry, scope: LeaderboardScope, me: boolean, mode: RunMode): HTMLLIElement {
  const li = el('li', `row${me ? ' me' : ''}`);
  tappable(li, e, mode);
  li.appendChild(el('span', `rank r${e.rank}`, String(e.rank)));
  li.appendChild(charIcon(e.character, 1));
  if (e.snoovatarUrl) {
    const img = el('img', 'avatar');
    img.src = e.snoovatarUrl;
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => img.remove());
    li.appendChild(img);
  }
  const look = timedLook(mode);
  if (look) return timedRow(li, e, scope, me, look);
  const who = el('div', 'who');
  who.appendChild(el('span', 'name', e.username));
  const byGoal = scope === 'today' && goal !== null;
  const meta = byGoal
    ? `${e.score} ${e.score === 1 ? 'GEM' : 'GEMS'} • ${fmtTime(e.timeMs)}`
    : scope === 'all' && e.day
      ? `DAY #${e.day} • ${fmtTime(e.timeMs)}`
      : fmtTime(e.timeMs);
  who.appendChild(el('span', 'meta', me ? `YOU • ${meta}` : meta));
  li.appendChild(who);
  const val = el('span', byGoal ? 'gems stat' : 'gems');
  if (byGoal && goal) {
    val.appendChild(twistIcon(twistId));
    val.appendChild(el('span', '', goalValue(goal, e.goal ?? 0)));
  } else {
    val.appendChild(el('span', 'gem-icon'));
    val.appendChild(el('span', '', String(e.score)));
  }
  li.appendChild(val);
  return li;
}

function stateNote(list: HTMLElement, text: string, spin = false): void {
  list.replaceChildren();
  const li = el('li', 'state');
  const box = el('div');
  if (spin) {
    box.appendChild(el('span', 'gem-icon spin'));
    box.appendChild(el('br'));
  }
  box.appendChild(document.createTextNode(text));
  li.appendChild(box);
  list.appendChild(li);
}

/** What the open tab ranks, as the list's first line. */
function keyLine(scope: LeaderboardScope, mode: RunMode): HTMLLIElement {
  const li = el('li', 'key');
  const look = timedLook(mode);
  if (look) {
    li.appendChild(look.scoreIcon(2));
    li.appendChild(
      el('span', '', `RANKED BY ${look.things}, ${scope === 'today' ? 'THEN LONGEST RUN' : 'BEST RUN EVER'}`)
    );
  } else if (scope === 'today' && goal) {
    li.appendChild(twistIcon(twistId));
    li.appendChild(el('span', '', `RANKED BY ${goal.name.toUpperCase()}`));
  } else {
    li.appendChild(el('span', 'gem-icon'));
    li.appendChild(el('span', '', 'RANKED BY GEMS, BEST RUN EVER'));
  }
  return li;
}

/** Renders tabs and rows into `container` and loads the chosen scope of `mode`'s boards. */
export function mountBoard(
  container: HTMLElement,
  initial: LeaderboardScope = 'today',
  mode: RunMode = 'hop'
): { refresh(): void } {
  container.replaceChildren();
  const tabs = el('div', 'tabs');
  const tabToday = el('button', 'stk yellow on');
  const look = timedLook(mode);
  if (look) tabToday.appendChild(look.scoreIcon(2));
  else if (goal) tabToday.appendChild(twistIcon(twistId));
  tabToday.appendChild(document.createTextNode('TODAY'));
  const tabAll = el('button', 'stk paper', 'ALL-TIME');
  tabs.append(tabToday, tabAll);
  const list = el('ol', 'stk paper rows');
  container.append(tabs, list);

  let scope: LeaderboardScope = initial;
  let token = 0;
  const runs = look ? look.runs : 'HOPS';

  const paint = (): void => {
    tabToday.className = `stk ${scope === 'today' ? 'yellow on' : 'paper'}`;
    tabAll.className = `stk ${scope === 'all' ? 'yellow on' : 'paper'}`;
  };

  const show = async (): Promise<void> => {
    const mine = ++token;
    paint();
    if (offline) {
      stateNote(list, `THE BOARD IS OFFLINE RIGHT NOW. YOUR ${runs} STILL COUNT FOR BRAGGING.`);
      return;
    }
    if (!cache.has(`${mode}:${scope}`)) stateNote(list, `FETCHING ${look ? look.players : 'HOPPERS'}`, true);
    try {
      const data = await load(scope, mode);
      if (mine !== token) return;
      list.replaceChildren(keyLine(scope, mode));
      if (data.top.length === 0) {
        stateNote(list, scope === 'today' ? `NO ${runs} YET TODAY. BE THE FIRST!` : `NO ${runs} YET. BE THE FIRST!`);
        return;
      }
      for (const e of data.top) list.appendChild(row(e, scope, e.username === myName, mode));
      if (data.me && !data.top.some((e) => e.username === data.me?.username)) {
        list.appendChild(el('li', 'row gap-row', '• • •'));
        list.appendChild(row(data.me, scope, true, mode));
      }
    } catch {
      if (mine !== token) return;
      stateNote(list, "COULDN'T LOAD THE BOARD. TRY AGAIN IN A BIT.");
    }
  };

  const pick = (s: LeaderboardScope): void => {
    if (s === scope) return;
    sfx.tap();
    scope = s;
    void show();
  };
  pressable(tabToday);
  pressable(tabAll);
  tabToday.addEventListener('click', () => pick('today'));
  tabAll.addEventListener('click', () => pick('all'));

  void show();
  return { refresh: () => void show() };
}
