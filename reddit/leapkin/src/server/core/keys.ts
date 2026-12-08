/** Redis key layout. Everything game-related is keyed by day number, not post. */
export const keys = {
  /** hash: u (user id), day, at (start ms), m (mode; missing = hop), used (claim counter) */
  run: (token: string) => `run:${token}`,
  /** string counter: ranked hop starts on a day */
  tries: (day: number, userId: string) => `tries:${day}:${userId}`,
  /** string counter: ranked drift starts on a day */
  driftTries: (day: number, userId: string) => `tries:drift:${day}:${userId}`,
  /** string counter: ranked brawl starts on a day */
  brawlTries: (day: number, userId: string) => `tries:brawl:${day}:${userId}`,
  /** zset userId -> packed score (best run of the day) */
  dayBoard: (day: number) => `lb:day:${day}`,
  /** hash userId -> JSON BoardMeta */
  dayMeta: (day: number) => `lbm:day:${day}`,
  /** zset userId -> packed score (best single ranked run ever) */
  allBoard: () => 'lb:all',
  allMeta: () => 'lbm:all',
  /** Drift boards: zset userId -> packDrift (kills, then longer time), plus meta hashes */
  driftDayBoard: (day: number) => `lb:drift:day:${day}`,
  driftDayMeta: (day: number) => `lbm:drift:day:${day}`,
  driftAllBoard: () => 'lb:drift:all',
  driftAllMeta: () => 'lbm:drift:all',
  /** Brawl boards: the same shape and packing as drift's */
  brawlDayBoard: (day: number) => `lb:brawl:day:${day}`,
  brawlDayMeta: (day: number) => `lbm:brawl:day:${day}`,
  brawlAllBoard: () => 'lb:brawl:all',
  brawlAllMeta: () => 'lbm:brawl:all',
  /** hash: character, bestEver, streak, longestStreak, lastDay */
  user: (userId: string) => `user:${userId}`,
  /** hash userId -> JSON StoredGhost (best run of the day, with track) */
  ghosts: (day: number) => `ghost:${day}`,
  /** zset userId -> ms of their latest ranked finish */
  recent: (day: number) => `recent:${day}`,
  /** hash slot (0..199) -> "x,y" ring buffer, plus its counter */
  stamps: (day: number) => `stamps:${day}`,
  stampCount: (day: number) => `stampn:${day}`,
  /** zset userId -> ms last seen via /live */
  live: (day: number) => `live:${day}`,
  /** hash: kind ('hub' | 'daily'), day, url */
  post: (postId: string) => `post:${postId}`,
  /** string: post id of the day's daily post; lock counter while creating */
  dailyPost: (day: number) => `daily:${day}`,
  dailyLock: (day: number) => `dailylock:${day}`,
  /** string: post id of the newest hub post */
  hubPost: () => 'hub',
  /** hash day -> "gems,goal" (the user's sticker book: days they finished a run) */
  stickers: (userId: string) => `stickers:${userId}`,
  /** string counter: shares per user per day */
  shares: (day: number, userId: string) => `share:${day}:${userId}`,
};

export const DAY_SECONDS = 86_400;
