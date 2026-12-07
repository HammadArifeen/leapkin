import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { dayNumberFor } from '../../shared/days.ts';
import { createHubPost, ensureTodayPost } from '../posting.ts';

export const triggers = new Hono();

/** On install: the hub post (pinned) plus today's daily post. */
triggers.post('/on-app-install', async (c) => {
  const now = new Date();
  const errors: string[] = [];
  try {
    await createHubPost(now);
  } catch (err) {
    console.error('Install: hub post failed:', err);
    errors.push('hub');
  }
  try {
    await ensureTodayPost(dayNumberFor(now), false);
  } catch (err) {
    console.error('Install: daily post failed:', err);
    errors.push('daily');
  }
  return c.json<TriggerResponse>(
    errors.length ? { status: 'error', message: `Failed: ${errors.join(', ')}` } : { status: 'success' },
    errors.length ? 400 : 200
  );
});
