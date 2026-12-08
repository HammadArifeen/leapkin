import { DRIFT_RUN_MS } from '../../shared/api.ts';
import { dayInfo, goalText } from '../../shared/days.ts';

export const MAX_SHARES_PER_DAY = 5;

/** `161000` -> `2:41` */
export const clockText = (ms: number): string => {
  const secs = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
};

/** Short, spoiler-free result line: gems, the day's stat, day, twist, desk and streak. */
export const shareText = (opts: {
  username: string;
  day: number;
  score: number;
  goal: number;
  streak: number;
  asUser: boolean;
}): string => {
  const { username, day, score, goal, streak, asUser } = opts;
  const info = dayInfo(day);
  const gems = `${score} gem${score === 1 ? '' : 's'}`;
  const stat = goalText(info.twist.goal, goal).toLowerCase();
  const where = info.twist.name;
  const streakLine = streak >= 2 ? ` ${streak}-day streak!` : '';
  const who = asUser ? 'I' : `u/${username}`;
  return `${who} hopped **${gems}** and got **${stat}** on Leapkin #${day} (${where}).${streakLine} Can you beat it?`;
};

type TimedShare = {
  username: string;
  day: number;
  kills: number;
  timeMs: number;
  streak: number;
  asUser: boolean;
};

/** `did` is what the player did, e.g. `squashed **34 bugs** in Leapkin Drift`. */
const timedShareText = (opts: TimedShare, did: string): string => {
  const { username, day, timeMs, streak, asUser } = opts;
  const time = timeMs >= DRIFT_RUN_MS ? `survived all ${clockText(DRIFT_RUN_MS)}!` : clockText(timeMs);
  const streakLine = streak >= 2 ? ` ${streak}-day streak!` : '';
  const who = asUser ? 'I' : `u/${username}`;
  return `${who} ${did} (${time}) on Leapkin #${day}.${streakLine} Can you beat it?`;
};

/** Drift's result line: bugs squashed and how long the car lasted. */
export const driftShareText = (opts: TimedShare): string =>
  timedShareText(opts, `squashed **${opts.kills} bug${opts.kills === 1 ? '' : 's'}** in Leapkin Drift`);

/** Brawl's result line: stickies peeled and how long the critter lasted. */
export const brawlShareText = (opts: TimedShare): string =>
  timedShareText(opts, `peeled **${opts.kills} ${opts.kills === 1 ? 'sticky' : 'stickies'}** in Leapkin Brawl`);
