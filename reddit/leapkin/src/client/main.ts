// Game page (expanded view). Order matters: the bridge is installed before the
// engine starts, the start screen paints instantly, and Godot downloads behind
// it. See docs/superpowers/plans/2026-12-06-leapkin.md, contracts A and B.

import { isGodotReady, on, send, type RunEndEvent } from './bridge';
import type {
  CharacterId,
  FinishResponse,
  InitResponse,
  ModeInit,
  RunConfig,
  RunMode,
  RunResult,
  StickerEntry,
} from '../shared/api';
import { isTimed } from '../shared/api';
import { CHARACTERS } from '../shared/characters';
import { dayConfigParts, dayForTwist, dayInfo, dayNumberFor } from '../shared/days';
import { api, ApiFailure, MOCK } from './api';
import { askLogin, goTo, subredditName, toast } from './devvit';
import { bootGodot } from './godot-loader';
import { live } from './live';
import { MODE_WORD, loadMode, nextMode, saveMode, setModeClass } from './modes';
import { configureBoards, mountBoard } from './screens/board';
import { bindModeSwitch, isSwitching, playModeSwitch, setModeLook } from './screens/mode';
import { bindResult, hideResult, resultVisible, showResult, type ResultKind } from './screens/result';
import { CharacterSelect } from './screens/select';
import {
  bindStartButtons,
  isStartRevealed,
  markReady,
  paintDeco,
  paintStart,
  setLoadError,
  setLoadProgress,
  setStartBusy,
  type StartMode,
} from './screens/start';
import { sfx, unlockAudio } from './sfx';
import { paintBook, paintTwists } from './stickers';
import { $, installStickers, pressable, replay, wait } from './ui';

type Phase = 'select' | 'starting' | 'playing' | 'finishing' | 'result';

type Run = {
  id: number;
  token: string | null;
  ranked: boolean;
  config: RunConfig;
  character: CharacterId;
  ended: boolean;
  startedAt: number;
  /** A twist tried from the all-twists list: local practice, nothing saved. */
  trial: boolean;
};

const DEFAULT_UNLOCKED: CharacterId[] = CHARACTERS.filter((c) => c.unlock === null).map((c) => c.id);

const emptyStats = (): ModeInit => ({ triesLeft: 0, bestToday: null, top3: [] });

type State = {
  init: InitResponse | null;
  offline: boolean;
  loaded: boolean;
  phase: Phase;
  /** The game picked on the start screen (saved on this device). */
  mode: RunMode;
  run: Run | null;
  runSeq: number;
  lastScore: number;
  /** The day's stat from the last run (see `Goal`). */
  lastGoal: number;
  lastTimeMs: number;
  /** Each mode's tries, best today and top 3 on the post's day. */
  stats: Record<RunMode, ModeInit>;
  streak: number;
  unlocked: CharacterId[];
  liveCount: number;
  playedToday: number;
  stickers: StickerEntry[];
};

const state: State = {
  init: null,
  offline: false,
  loaded: false,
  phase: 'select',
  mode: loadMode(),
  run: null,
  runSeq: 0,
  lastScore: 0,
  lastGoal: 0,
  lastTimeMs: 0,
  stats: { hop: emptyStats(), drift: emptyStats(), brawl: emptyStats() },
  streak: 0,
  unlocked: DEFAULT_UNLOCKED,
  liveCount: 0,
  playedToday: 0,
  stickers: [],
};

let profileTimer = 0;

const select = new CharacterSelect((id) => {
  send({ type: 'character', id });
  if (!state.init?.username || state.offline) return;
  window.clearTimeout(profileTimer);
  profileTimer = window.setTimeout(() => {
    api
      .profile(id)
      .then((p) => {
        state.unlocked = p.unlocked;
      })
      .catch(() => undefined);
  }, 700);
});

// ---------------------------------------------------------------- helpers

function loggedIn(): boolean {
  return !state.offline && !!state.init?.username;
}

function isCurrentDay(): boolean {
  return state.offline || (state.init?.isCurrentDay ?? true);
}

/** The selected mode's tries, best and top 3. */
function stats(): ModeInit {
  return state.stats[state.mode];
}

function canRankNow(): boolean {
  return loggedIn() && isCurrentDay() && stats().triesLeft > 0;
}

function startMode(): StartMode {
  if (state.offline) return 'offline';
  if (!state.init) return 'offline';
  if (!state.init.isCurrentDay) return 'past';
  if (!state.init.username) return 'anon';
  return stats().triesLeft > 0 ? 'ranked' : 'no_tries';
}

/** Today's day number: the server's when it has answered, else this clock's. */
const todayNumber = (): number => state.init?.today.day ?? dayNumberFor(new Date());

function localConfig(character: CharacterId, mode: RunMode, day = dayNumberFor(new Date())): RunConfig {
  const info = dayInfo(day);
  return { mode, seed: info.seed, day, ranked: false, character, ...dayConfigParts(info) };
}

/** The post's day (or today's, offline). */
function postInfo(): ReturnType<typeof dayInfo> {
  const init = state.init;
  const day = init ? init.postDay : dayNumberFor(new Date());
  return init && init.postDay === init.today.day ? init.today : dayInfo(day);
}

function paint(): void {
  const init = state.init;
  const info = postInfo();
  const day = info.day;
  paintStart({
    day,
    dateUtc: info.dateUtc,
    twistId: info.twist.id,
    twistName: info.twist.name,
    twistDesc: info.twist.desc,
    map: info.map,
    goal: info.twist.goal,
    stickers: loggedIn() ? state.stickers.length : null,
    streak: state.streak,
    triesLeft: stats().triesLeft,
    mode: startMode(),
    top3: state.offline ? null : stats().top3,
    pending: !state.loaded,
    runMode: state.mode,
    best: stats().bestToday,
  });
  paintLiveLine();
  const link = $('login-btn');
  if (init && !init.isCurrentDay) {
    link.hidden = !init.todayPostUrl;
    link.textContent = `PLAY TODAY'S ${MODE_WORD[state.mode]}`;
  }
  // The panels and links above may have changed height: refit the hero.
  select.layout();
}

function paintLiveLine(): void {
  const line = $('live-line');
  // Drift and brawl have no live room.
  if (state.offline || !state.loaded || isTimed(state.mode)) {
    line.hidden = true;
    return;
  }
  line.hidden = false;
  const past = state.init !== null && !state.init.isCurrentDay;
  line.classList.toggle('past', past);
  const n = Math.max(state.liveCount, live.activeCount());
  $('live-now').textContent = `${n} HOPPING NOW`;
  $('live-played').textContent = past ? `${state.playedToday} HOPPED THAT DAY` : `${state.playedToday} PLAYED TODAY`;
}

async function loadInit(): Promise<void> {
  try {
    const init = await api.init();
    state.init = init;
    state.offline = false;
    state.stats = {
      hop: { triesLeft: init.triesLeft, bestToday: init.bestToday, top3: init.top3 },
      drift: { ...init.drift },
      brawl: { ...init.brawl },
    };
    state.streak = init.streak;
    state.unlocked = init.profile.unlocked.length > 0 ? init.profile.unlocked : DEFAULT_UNLOCKED;
    state.liveCount = init.liveCount;
    state.playedToday = init.playedToday;
    state.stickers = init.stickers ?? [];
  } catch (err) {
    console.warn('[leapkin] /api/init failed, playing offline:', err);
    state.offline = true;
  }
  state.loaded = true;
  const info = postInfo();
  configureBoards({
    offline: state.offline,
    username: state.init?.username ?? null,
    goal: info.twist.goal,
    twistId: info.twist.id,
  });
}

// ------------------------------------------------------------ start screen

function showStartScreen(): void {
  const start = $('start');
  start.hidden = false;
  replay(start, 'arriving');
  select.layout();
  select.resume();
  select.setUnlocked(state.unlocked);
  paint();
}

async function hideStartScreen(): Promise<void> {
  const start = $('start');
  start.classList.remove('arriving');
  start.classList.add('leaving');
  await wait(500);
  start.hidden = true;
  start.classList.remove('leaving');
  select.pause();
}

type SheetMode = 'board' | 'book' | 'twists';

const SHEET_TITLE: Readonly<Record<SheetMode, string>> = {
  board: 'LEADERBOARD',
  book: 'STICKER BOOK',
  twists: 'ALL 10 TWISTS',
};

function openSheet(mode: SheetMode = 'board'): void {
  const sheet = $('sheet');
  sheet.classList.remove('closing');
  sheet.hidden = false;
  $('sheet-title').textContent = SHEET_TITLE[mode];
  // The board is the selected mode's, and says so.
  const tag = $('sheet-mode');
  tag.hidden = mode !== 'board';
  tag.textContent = MODE_WORD[state.mode];
  setModeClass(tag, state.mode);
  const board = $('sheet-board');
  const book = $('sheet-book');
  const twists = $('sheet-twists');
  board.hidden = mode !== 'board';
  book.hidden = mode !== 'book';
  twists.hidden = mode !== 'twists';
  const today = todayNumber();
  if (mode === 'board') mountBoard(board, 'today', state.mode);
  else if (mode === 'book') paintBook(book, state.stickers, today);
  else paintTwists(twists, dayInfo(today).twist.id, (id) => void beginRun(true, id));
}

// ------------------------------------------------------------- mode switch

function switchMode(): void {
  if (state.phase !== 'select' || $('start').hidden || isSwitching()) return;
  const from = state.mode;
  const to = nextMode(from);
  state.mode = to;
  saveMode(to);
  send({ type: 'mode', mode: to });
  void playModeSwitch(from, to, () => {
    if (state.phase === 'select') paint();
  });
}

function closeSheet(): void {
  const sheet = $('sheet');
  if (sheet.hidden) return;
  sheet.classList.add('closing');
  window.setTimeout(() => {
    sheet.hidden = true;
    sheet.classList.remove('closing');
  }, 220);
}

// ---------------------------------------------------------------- run flow

/**
 * Starts a run. `trialTwist` is a twist picked from the all-twists list: a
 * hop practice round of that twist, played locally with nothing saved.
 */
async function beginRun(practice: boolean, trialTwist: string | null = null): Promise<void> {
  if (state.phase === 'starting' || state.phase === 'playing' || state.phase === 'finishing') return;
  if (!isStartRevealed() || isSwitching()) return;
  const trial = trialTwist !== null;
  if (trial && state.mode !== 'hop') return;
  const fromResult = resultVisible();
  const mode = state.mode;
  // Drift and brawl have no ghosts, death stamps or live room.
  const hop = mode === 'hop';
  state.phase = 'starting';
  closeSheet();
  sfx.go();

  if (select.displayedLocked) select.showCommitted(false);
  const character = select.committed;
  const wantRanked = !practice && canRankNow();

  if (fromResult) {
    $('again-btn').classList.add('busy');
  } else {
    setStartBusy(true, 'GET SET');
    void select.celebrate(true);
  }
  const minShow = wait(fromResult ? 250 : 900);

  const [startRes, ghostsRes] = await Promise.all([
    state.offline || trial ? Promise.resolve(null) : api.runStart(!wantRanked, mode).catch(() => null),
    state.offline || trial || !hop ? Promise.resolve(null) : api.ghosts().catch(() => null),
  ]);

  let token: string | null = null;
  let ranked = false;
  let config: RunConfig;
  if (startRes) {
    token = startRes.runToken;
    ranked = startRes.ranked;
    state.stats[mode].triesLeft = startRes.triesLeft;
    config = { ...startRes.config, character };
    if (wantRanked && !ranked && startRes.reason === 'login') toast('LOG IN TO PLAY RANKED. THIS ONE IS PRACTICE.');
  } else {
    // A trial plays the next day that has the twist, so the game gets that day's setup.
    config = trial ? localConfig(character, mode, dayForTwist(trialTwist, todayNumber())) : localConfig(character, mode);
    if (!state.offline && !trial) toast("CAN'T REACH THE SERVER. THIS RUN IS PRACTICE.");
  }

  if (hop) {
    send({ type: 'ghosts', ghosts: ghostsRes?.ghosts ?? [] });
    send({ type: 'stamps', points: ghostsRes?.stamps ?? [] });
  }
  send({ type: 'start', config });

  const run: Run = {
    id: ++state.runSeq,
    token,
    ranked,
    config,
    character,
    ended: false,
    startedAt: performance.now(),
    trial,
  };
  state.run = run;

  await minShow;
  if (fromResult) {
    hideResult();
  } else {
    await hideStartScreen();
    setStartBusy(false, startLabelFor());
  }
  state.phase = 'playing';
  focusGame();
  if (!state.offline && hop && !trial) {
    live.start(config.day, character, (n) => {
      state.liveCount = n;
    });
  }
}

function startLabelFor(): string {
  const m = startMode();
  return m === 'ranked' ? 'START' : m === 'anon' || m === 'offline' ? 'PLAY' : 'PRACTICE';
}

function focusGame(): void {
  const canvas = document.getElementById('canvas');
  if (canvas instanceof HTMLCanvasElement) canvas.focus({ preventScroll: true });
}

on('pos', (e) => live.pos(e.x, e.y, e.h, e.s));

on('run_end', (e) => {
  const run = state.run;
  if (!run || run.ended || state.phase !== 'playing') return;
  run.ended = true;
  state.lastScore = e.score;
  state.lastGoal = isTimed(run.config.mode) ? 0 : e.goal;
  state.lastTimeMs = e.timeMs;
  state.phase = 'finishing';
  live.stop();
  void finishRun(run, e);
});

/**
 * Today's board order. Hop: the day's stat, then gems, then the faster time.
 * Drift and brawl: the score, then the longer run.
 */
function betterRun(mode: RunMode, a: RunResult, b: RunResult): boolean {
  if (isTimed(mode)) return a.score !== b.score ? a.score > b.score : a.timeMs > b.timeMs;
  const ga = a.goal ?? 0;
  const gb = b.goal ?? 0;
  return ga !== gb ? ga > gb : a.score !== b.score ? a.score > b.score : a.timeMs < b.timeMs;
}

async function finishRun(run: Run, e: RunEndEvent): Promise<void> {
  const mode = run.config.mode;
  const timed = isTimed(mode);
  const { score, timeMs, track, death } = e;
  // Drift and brawl have no quest stat.
  const rawGoal = timed ? 0 : e.goal;
  const deathBeat = wait(900);
  let finish: FinishResponse | null = null;
  let kind: ResultKind;
  let alreadySaved = false;
  /** Why a ranked run could not be saved (shown to the player, never swallowed). */
  let failNote = '';
  if (run.token) {
    const req = { runToken: run.token, score, timeMs, goal: rawGoal, track, death, character: run.character };
    // One retry on a network failure. The token is single-use, so if the first
    // call did land, the retry answers 409, which means "already saved".
    for (let attempt = 0; attempt < 2 && !finish && !alreadySaved; attempt++) {
      try {
        finish = await api.runFinish(req);
      } catch (err) {
        console.warn('[leapkin] run/finish failed:', err);
        if (!(err instanceof ApiFailure)) {
          failNote = 'SOMETHING WENT WRONG';
          break;
        }
        if (err.status === 409) alreadySaved = true;
        else if (err.status === 401) askLogin();
        failNote = err.status === 0 ? "CAN'T REACH THE SERVER" : err.message.toUpperCase();
        if (err.status !== 0) break;
      }
    }
  }
  if (!run.token) kind = 'offline';
  else if (finish) kind = finish.ranked ? 'ranked' : 'practice';
  else if (alreadySaved) kind = run.ranked ? 'saved' : 'practice';
  else kind = run.ranked ? 'unsubmitted' : 'practice';

  // The server caps the stat by gems; show what it counted.
  const goal = finish ? finish.goal : rawGoal;
  state.lastGoal = goal;
  const modeStats = state.stats[mode];
  if (finish) {
    // Drift and brawl runs earn no stickers.
    if (!timed && finish.newSticker && !state.stickers.some((s) => s.day === run.config.day)) {
      state.stickers = [...state.stickers, { day: run.config.day, gems: score, goal }];
    }
    for (const s of timed ? [] : state.stickers) {
      if (s.day !== run.config.day) continue;
      s.gems = Math.max(s.gems, score);
      s.goal = Math.max(s.goal, goal);
    }
    modeStats.triesLeft = finish.triesLeft;
    modeStats.bestToday = finish.bestToday;
    state.streak = finish.streak;
    if (finish.newUnlocks.length > 0) {
      state.unlocked = [...new Set([...state.unlocked, ...finish.newUnlocks])];
      select.setUnlocked(state.unlocked);
    }
  } else if (kind === 'offline' && !run.trial) {
    const best = modeStats.bestToday;
    const mine: RunResult = timed ? { score, timeMs } : { score, timeMs, goal };
    if (!best || betterRun(mode, mine, best)) modeStats.bestToday = mine;
  }
  const twist = dayInfo(run.config.day).twist;

  await deathBeat;
  state.phase = 'result';
  if (kind === 'unsubmitted') toast(`SCORE NOT SAVED: ${failNote || 'TRY AGAIN'}`);
  await showResult({
    kind,
    mode,
    score,
    timeMs,
    day: run.config.day,
    finish,
    bestToday: modeStats.bestToday,
    streak: state.streak,
    nextRanked: !run.trial && canRankNow(),
    triesLeft: modeStats.triesLeft,
    loggedIn: loggedIn(),
    character: run.character,
    subreddit: subredditName() ?? (MOCK ? 'leapkin_dev' : null),
    boards: !state.offline && !run.trial,
    goal,
    goalDef: twist.goal,
    twistId: twist.id,
    newSticker: !timed && (finish?.newSticker ?? false),
    stickerCount: state.stickers.length,
    survived: timed && e.survived,
    trial: run.trial,
  });
}

// ----------------------------------------------------------------- wiring

bindStartButtons({
  start: () => void beginRun(false),
  practice: () => void beginRun(true),
  login: () => {
    const init = state.init;
    if (init && !init.isCurrentDay && init.todayPostUrl) goTo(init.todayPostUrl);
    else askLogin();
  },
  board: () => openSheet('board'),
  book: () => openSheet('book'),
  twists: () => openSheet('twists'),
});

bindResult({
  again: () => {
    if (state.phase !== 'result') return;
    // A twist trial replays the same twist.
    const last = state.run;
    if (last?.trial) void beginRun(true, last.config.twistId);
    else void beginRun(!canRankNow());
  },
  share: (btn) => {
    const run = state.run;
    if (btn.classList.contains('busy') || !run) return;
    btn.classList.add('busy');
    const req =
      isTimed(run.config.mode)
        ? { score: state.lastScore, mode: run.config.mode, timeMs: state.lastTimeMs }
        : { score: state.lastScore, goal: state.lastGoal };
    api
      .share(req)
      .then(() => {
        btn.textContent = 'SHARED!';
        toast('SHARED TO THE COMMENTS!');
      })
      .catch((err: unknown) => {
        btn.classList.remove('busy');
        toast(err instanceof ApiFailure && err.status !== 0 ? err.message.toUpperCase() : "COULDN'T SHARE. TRY AGAIN.");
      });
  },
  menu: () => {
    if (state.phase !== 'result') return;
    hideResult();
    state.phase = 'select';
    showStartScreen();
    void loadInit().then(() => {
      if (state.phase === 'select') paint();
    });
  },
  login: askLogin,
  book: () => openSheet('book'),
});

const closeBtn = $('sheet-close');
pressable(closeBtn, () => sfx.tap());
closeBtn.addEventListener('click', closeSheet);
$('sheet-backdrop').addEventListener('click', closeSheet);

window.addEventListener('pointerdown', unlockAudio, { capture: true });

window.addEventListener('keydown', (e) => {
  if (!$('sheet').hidden) {
    if (e.key === 'Escape') closeSheet();
    return;
  }
  if (state.phase === 'select' && !$('start').hidden) {
    if (e.key === 'ArrowLeft') select.flip(-1);
    else if (e.key === 'ArrowRight') select.flip(1);
    else if (e.key === 'Enter') void beginRun(false);
    else return;
    e.preventDefault();
  } else if (state.phase === 'result' && e.key === 'Enter') {
    e.preventDefault();
    void beginRun(!canRankNow());
  }
});

on('ready', () => {
  markReady();
  send({ type: 'character', id: select.committed });
  // The idle scene behind the start screen is hop's unless told otherwise.
  if (state.mode !== 'hop') send({ type: 'mode', mode: state.mode });
});

// ------------------------------------------------------------------- boot

installStickers();
setModeLook(state.mode);
bindModeSwitch(switchMode);
paintDeco();
select.init('leapkin', DEFAULT_UNLOCKED);
select.resume();
paint();

void loadInit().then(() => {
  const profile = state.init?.profile;
  select.init(profile && state.unlocked.includes(profile.character) ? profile.character : 'leapkin', state.unlocked);
  paint();
});

bootGodot((fraction, label) => setLoadProgress(fraction, label))
  .then(() => {
    // Older exports without the bridge never say `ready`; don't strand the player.
    window.setTimeout(() => {
      if (!isGodotReady()) {
        console.warn('[leapkin] no ready event from Godot; showing START anyway');
        markReady();
      }
    }, 8000);
  })
  .catch((err: unknown) => {
    console.error('[leapkin] boot failed:', err);
    setLoadError("COULDN'T LOAD. TAP TO RETRY");
    $('loadbar').addEventListener('click', () => window.location.reload(), { once: true });
  });
