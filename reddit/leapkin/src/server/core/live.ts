import { DAY_SECONDS, keys } from './keys.ts';
import type { Store } from './store.ts';

/** A player counts as live if seen via /live in the last 10 s. */
export const LIVE_WINDOW_MS = 10_000;

export const liveCount = async (store: Store, day: number, nowMs: number): Promise<number> => {
  await store.zRemRangeByScore(keys.live(day), 0, nowMs - LIVE_WINDOW_MS);
  return store.zCard(keys.live(day));
};

export const markLive = async (store: Store, day: number, userId: string, nowMs: number): Promise<number> => {
  await store.zAdd(keys.live(day), { member: userId, score: nowMs });
  await store.expire(keys.live(day), 2 * DAY_SECONDS);
  return liveCount(store, day, nowMs);
};
