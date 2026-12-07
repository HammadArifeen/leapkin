import { DRIFT_RUN_MS } from '../../shared/api.ts';
import { MAP_NAMES, dayInfo, goalText } from '../../shared/days.ts';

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
  const where = `${info.twist.name} on the ${MAP_NAMES[info.map]}`;
  const streakLine = streak >= 2 ? ` ${streak}-day streak!` : '';
  const who = asUser ? 'I' : `u/${username}`;
  return `${who} hopped **${gems}** and got **${stat}** on Leapkin #${day} (${where}).${streakLine} Can you beat it?`;
};

/** Drift's result line: bugs squashed and how long the car lasted. */
export const driftShareText = (opts: {
  username: string;
  day: number;
  kills: number;
  timeMs: number;
  streak: number;
  asUser: boolean;
}): string => {
  const { username, day, kills, timeMs, streak, asUser } = opts;
  const bugs = `${kills} bug${kills === 1 ? '' : 's'}`;
  const time = timeMs >= DRIFT_RUN_MS ? `survived all ${clockText(DRIFT_RUN_MS)}!` : clockText(timeMs);
  const streakLine = streak >= 2 ? ` ${streak}-day streak!` : '';
  const who = asUser ? 'I' : `u/${username}`;
  return `${who} squashed **${bugs}** in Leapkin Drift (${time}) on Leapkin #${day}.${streakLine} Can you beat it?`;
};
