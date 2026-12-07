import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { dayNumberFor } from '../../shared/days.ts';
import { ensureTodayPost } from '../posting.ts';

export const scheduler = new Hono();

/** Cron `0 0 * * *` (UTC): "Leapkin #N: <twist>" for the new day, once. */
scheduler.post('/daily-post', async (c) => {
  // Look 2 minutes ahead so a tick that fires a moment early still makes the new day.
  const day = dayNumberFor(new Date(Date.now() + 120_000));
  try {
    const { postId, created } = await ensureTodayPost(day, false);
    console.log(`Daily post for day ${day}: ${postId} (${created ? 'created' : 'already there'})`);
  } catch (err) {
    console.error(`Daily post for day ${day} failed:`, err);
    return c.json<TaskResponse>({}, 500);
  }
  return c.json<TaskResponse>({}, 200);
});
