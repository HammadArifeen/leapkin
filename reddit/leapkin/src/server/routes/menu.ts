import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { dayNumberFor } from '../../shared/days.ts';
import { createHubPost, ensureTodayPost } from '../posting.ts';

export const menu = new Hono();

menu.post('/create-daily', async (c) => {
  try {
    const day = dayNumberFor(new Date());
    const { url, created } = await ensureTodayPost(day, true);
    return c.json<UiResponse>({
      showToast: created ? `Leapkin #${day} is up` : `Leapkin #${day} already exists`,
      navigateTo: url,
    });
  } catch (err) {
    console.error('Create daily post failed:', err);
    return c.json<UiResponse>({ showToast: "Couldn't create today's Leapkin" }, 400);
  }
});

menu.post('/create-hub', async (c) => {
  try {
    const post = await createHubPost(new Date());
    return c.json<UiResponse>({ showToast: 'Hub post created', navigateTo: post.url });
  } catch (err) {
    console.error('Create hub post failed:', err);
    return c.json<UiResponse>({ showToast: "Couldn't create the hub post" }, 400);
  }
});
