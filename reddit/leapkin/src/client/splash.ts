// Feed card (inline view). Tiny on purpose: no Godot, one API call.
// Today: logo, Daily #N, twist, date, PLAY (opens the game), live counts and
// the day's stat to beat. Past days: "Final results" podium (ranked by that
// day's stat) and a button to today's post.

import type { CharacterId, DayInfo, InitResponse, LeaderboardEntry } from '../shared/api';
import { MAP_NAMES, dayInfo, dayNumberFor, goalText, goalValue } from '../shared/days';
import { api } from './api';
import { confettiColors } from './chars';
import { expand, goTo } from './devvit';
import { confetti } from './fx';
import { sfx, unlockAudio } from './sfx';
import { Sprite } from './sprites';
import { twistIcon } from './stickers';
import { $, el, fmtDate, installStickers, pressable } from './ui';

const OPEN: CharacterId[] = ['puff', 'volt', 'mochi'];

installStickers();

const today = dayNumberFor(new Date());
paintHeader(dayInfo(today), false);

const scale = window.innerHeight < 470 || window.innerWidth <= 360 ? 3 : 4;
const left = new Sprite('leapkin', scale);
const right = new Sprite(OPEN[Math.floor(Math.random() * OPEN.length)] ?? 'puff', scale);
$('buddy-left').appendChild(left.el);
$('buddy-right').appendChild(right.el);
left.idle();
window.setTimeout(() => right.idle(), 700);

const play = $('play-btn');
pressable(play, () => {
  sfx.tap();
  void left.picked().then(() => left.idle());
  void right.picked().then(() => right.idle());
});
play.addEventListener('click', (e) => openGame(e));
window.addEventListener('pointerdown', unlockAudio, { capture: true });

function openGame(e: MouseEvent): void {
  const r = play.getBoundingClientRect();
  confetti(r.left + r.width / 2, r.top, confettiColors('leapkin'), 40, 0.9);
  if (!expand(e)) {
    // Outside Reddit (local preview): open the game page directly.
    window.setTimeout(() => {
      window.location.href = `index.html${window.location.search}`;
    }, 250);
  }
}

function paintHeader(info: DayInfo, past: boolean): void {
  $('day-num').textContent = past ? `DAY #${info.day}` : `DAILY #${info.day}`;
  $('day-date').textContent = fmtDate(info.dateUtc);
  const desk = MAP_NAMES[info.map].toUpperCase();
  $('twist-k').textContent = `${past ? 'THAT DAY' : 'TODAY'} ON THE ${desk}`;
  $('twist-name').textContent = info.twist.name.toUpperCase();
  $('twist-icon').setAttribute('src', `/art/twists/${info.twist.id}.png`);
  // The card wears the day's desk pattern, so each day looks different in the feed.
  document.body.style.backgroundImage = `url('/art/maps/${info.map}_board.png')`;
}

/** Under PLAY: the stat today's board ranks, or the run to beat. */
function paintLeader(info: DayInfo, top: LeaderboardEntry | undefined): void {
  const leader = $('leader-line');
  leader.hidden = false;
  if (top) {
    leader.replaceChildren(
      el('span', 'nm', `TO BEAT: ${top.username.toUpperCase()}`),
      twistIcon(info.twist.id),
      el('span', '', goalText(info.twist.goal, top.goal ?? 0))
    );
  } else {
    leader.replaceChildren(twistIcon(info.twist.id), el('span', '', `TODAY'S BOARD: ${info.twist.goal.name.toUpperCase()}`));
  }
}

function paintLive(init: InitResponse, info: DayInfo): void {
  const line = $('live-line');
  const text = $('live-text');
  if (init.liveCount > 0 || init.playedToday > 0) {
    text.textContent = `${init.liveCount} HOPPING NOW • ${init.playedToday} PLAYED TODAY`;
    line.classList.toggle('quiet', init.liveCount === 0);
  } else {
    text.textContent = 'NOBODY YET TODAY. GO FIRST!';
    line.classList.add('quiet');
  }
  paintLeader(info, init.top3[0]);
}

function podiumStep(info: DayInfo, entry: LeaderboardEntry | undefined, place: 1 | 2 | 3): HTMLElement {
  const colors = { 1: 'yellow', 2: 'white', 3: 'pink' };
  const step = el('div', `step p${place}${entry ? '' : ' empty'}`);
  const short = window.innerHeight < 400;
  const size = place === 1 ? (short ? 3 : 4) : short ? 2 : 3;
  const sprite = new Sprite(entry?.character ?? 'leapkin', size, !entry);
  step.appendChild(sprite.el);
  if (entry) window.setTimeout(() => sprite.idle(), place * 300);
  step.appendChild(el('div', 'who', entry ? entry.username : '---'));
  const block = el('div', `stk ${colors[place]} block`);
  block.appendChild(el('span', 'n', String(place)));
  if (entry) {
    const g = el('span', 'g');
    g.append(twistIcon(info.twist.id), el('span', '', goalValue(info.twist.goal, entry.goal ?? 0)));
    block.appendChild(g);
  }
  step.appendChild(block);
  return step;
}

function paintFinal(init: InitResponse, info: DayInfo): void {
  $('today').hidden = true;
  document.body.classList.add('past');
  const final = $('final');
  final.hidden = false;
  const title = $('final-title');
  title.replaceChildren();
  [...'FINAL RESULTS'].forEach((ch, i) => {
    const s = el('span', '', ch);
    s.style.setProperty('--i', String(i));
    title.appendChild(s);
  });
  const podium = $('podium');
  podium.replaceChildren(
    podiumStep(info, init.top3[1], 2),
    podiumStep(info, init.top3[0], 1),
    podiumStep(info, init.top3[2], 3)
  );
  left.stop();
  right.stop();
  const btn = $('today-btn');
  pressable(btn, () => sfx.tap());
  btn.addEventListener('click', (e) => {
    const r = btn.getBoundingClientRect();
    const first = init.top3[0];
    confetti(r.left + r.width / 2, r.top, confettiColors(first ? first.character : 'leapkin'), 40, 0.9);
    if (init.todayPostUrl) goTo(init.todayPostUrl);
    else openGame(e);
  });
}

api
  .init()
  .then((init) => {
    const past = !init.isCurrentDay;
    const info = init.postDay === init.today.day ? init.today : dayInfo(init.postDay);
    paintHeader(info, past);
    if (past) paintFinal(init, info);
    else paintLive(init, info);
  })
  .catch(() => {
    // Offline: the card still works from the local day info.
    paintLeader(dayInfo(today), undefined);
  });
