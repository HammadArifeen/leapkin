import { context, reddit, redis } from '@devvit/web/server';
import { isT3 } from '@devvit/web/shared';
import { dayInfo, dayNumberFor } from '../shared/days.ts';
import {
  dailyPostId,
  ensureDailyPost,
  forgetDailyPost,
  getPostRecord,
  recordHubPost,
  type CreatedPost,
} from './core/posts.ts';
import type { Store } from './core/store.ts';

export const store: Store = redis;

type PostLike = { id: string; permalink: string };

const urlOf = (post: PostLike): string =>
  post.permalink
    ? `https://www.reddit.com${post.permalink}`
    : `https://www.reddit.com/r/${context.subredditName}/comments/${post.id.replace(/^t3_/, '')}/`;

export const dailyTitle = (day: number): string => `Leapkin #${day}: ${dayInfo(day).twist.name}`;

const createDailyPost = async (day: number): Promise<CreatedPost> => {
  const post = await reddit.submitCustomPost({
    title: dailyTitle(day),
    postData: { kind: 'daily', day },
    textFallback: { text: `Leapkin #${day} is today's daily hop. Open this post in the Reddit app or on new Reddit to play.` },
  });
  return { id: post.id, url: urlOf(post) };
};

/** A new hub post (serves the current day forever). Pinned when the app can. */
export const createHubPost = async (now: Date): Promise<CreatedPost> => {
  const post = await reddit.submitCustomPost({
    title: "Leapkin: today's daily hop",
    postData: { kind: 'hub' },
    textFallback: { text: 'Leapkin is a daily hop game. Open this post in the Reddit app or on new Reddit to play.' },
  });
  const created = { id: post.id, url: urlOf(post) };
  await recordHubPost(store, created, dayNumberFor(now));
  try {
    await post.sticky(1);
  } catch (err) {
    console.warn('Could not pin the hub post:', err);
  }
  return created;
};

/** A post is gone if it can't be fetched or a moderator removed it. */
const postAlive = async (postId: string): Promise<boolean> => {
  if (!isT3(postId)) return false;
  try {
    const post = await reddit.getPostById(postId);
    return !post.removed;
  } catch {
    return false;
  }
};

/**
 * Today's daily post, created at most once. With `checkAlive`, a recorded post
 * that was deleted or removed is forgotten and made again.
 */
export const ensureTodayPost = async (
  day: number,
  checkAlive: boolean
): Promise<{ postId: string; url: string; created: boolean }> => {
  if (checkAlive) {
    const existing = await dailyPostId(store, day);
    if (existing && !(await postAlive(existing))) await forgetDailyPost(store, day);
  }
  const { postId, created } = await ensureDailyPost(store, day, () => createDailyPost(day));
  const rec = await getPostRecord(store, postId);
  return { postId, url: rec?.url || urlOf({ id: postId, permalink: '' }), created };
};
