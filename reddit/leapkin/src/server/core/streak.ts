/** Consecutive UTC days with at least one ranked run. Pure. */

export type StreakState = {
  streak: number;
  longestStreak: number;
  /** Last day with a ranked run; 0 = never. */
  lastDay: number;
};

export const EMPTY_STREAK: StreakState = { streak: 0, longestStreak: 0, lastDay: 0 };

/** Counts a ranked run made on `day` (the run token's day). */
export const applyRankedRun = (s: StreakState, day: number): StreakState => {
  if (day <= s.lastDay) return s; // already counted today, or a late finish of an older day
  const streak = s.lastDay > 0 && s.lastDay === day - 1 ? s.streak + 1 : 1;
  return { streak, longestStreak: Math.max(s.longestStreak, streak), lastDay: day };
};

/** Streak as of `today`: it survives until a whole day is missed. */
export const currentStreak = (s: StreakState, today: number): number =>
  s.lastDay > 0 && s.lastDay >= today - 1 ? s.streak : 0;
