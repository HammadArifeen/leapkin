import { keys } from './keys.ts';
import type { Store } from './store.ts';

export type PostKind = 'hub' | 'daily';
export type PostRecord = { kind: PostKind; day: number; url: string };
export type CreatedPost = { id: string; url: string };

export type PostDay = {
  /** Current UTC day number. */
  today: number;
  /** The day this post serves: today for hubs, its own day for daily posts. */
  postDay: number;
  /** Hub, or a daily post whose day is today. Ranked play needs this. */
  isCurrentDay: boolean;
};

export const getPostRecord = async (store: Store, postId: string | null | undefined): Promise<PostRecord | null> => {
  if (!postId) return null;
  // Devvit's hGetAll can resolve null for a missing key.
  const h = (await store.hGetAll(keys.post(postId))) ?? {};
  if (h.kind !== 'hub' && h.kind !== 'daily') return null;
  const day = Number(h.day);
  return { kind: h.kind, day: Number.isFinite(day) ? day : 0, url: h.url ?? '' };
};

/** Unknown posts (e.g. made before this version) behave like the hub. */
export const resolvePostDay = (rec: PostRecord | null, today: number): PostDay => {
  if (rec?.kind === 'daily') return { today, postDay: rec.day, isCurrentDay: rec.day === today };
  return { today, postDay: today, isCurrentDay: true };
};

const savePostRecord = async (store: Store, postId: string, rec: PostRecord): Promise<void> => {
  await store.hSet(keys.post(postId), { kind: rec.kind, day: String(rec.day), url: rec.url });
};

export const recordHubPost = async (store: Store, post: CreatedPost, day: number): Promise<void> => {
  await savePostRecord(store, post.id, { kind: 'hub', day, url: post.url });
  await store.set(keys.hubPost(), post.id);
};

export const dailyPostId = async (store: Store, day: number): Promise<string | null> =>
  (await store.get(keys.dailyPost(day))) ?? null;

/** Forgets the day's daily post (e.g. a moderator deleted it) so it can be made again. */
export const forgetDailyPost = async (store: Store, day: number): Promise<void> => {
  await store.del(keys.dailyPost(day), keys.dailyLock(day));
};

/**
 * Creates the day's daily post once. Concurrent or repeated calls (cron,
 * install trigger, menu) get the existing post instead of a second one.
 */
export const ensureDailyPost = async (
  store: Store,
  day: number,
  create: () => Promise<CreatedPost>
): Promise<{ postId: string; created: boolean }> => {
  const existing = await dailyPostId(store, day);
  if (existing) return { postId: existing, created: false };
  const lock = await store.incrBy(keys.dailyLock(day), 1);
  await store.expire(keys.dailyLock(day), 120);
  if (lock !== 1) {
    const again = await dailyPostId(store, day);
    if (again) return { postId: again, created: false };
    throw new Error(`Daily post for day ${day} is already being created`);
  }
  try {
    const post = await create();
    await savePostRecord(store, post.id, { kind: 'daily', day, url: post.url });
    await store.set(keys.dailyPost(day), post.id);
    return { postId: post.id, created: true };
  } catch (err) {
    await store.del(keys.dailyLock(day));
    throw err;
  }
};

/** URL of the post where ranked play happens today: today's daily post, else the hub. */
export const todayPostUrl = async (store: Store, today: number): Promise<string | null> => {
  const ids = [await dailyPostId(store, today), (await store.get(keys.hubPost())) ?? null];
  for (const id of ids) {
    const rec = await getPostRecord(store, id);
    if (rec?.url) return rec.url;
  }
  return null;
};
