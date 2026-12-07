// Safe wrappers around the Devvit client APIs. Outside Reddit (local preview,
// ?mock=1) there is no `devvit` global, so every call degrades quietly.

import {
  connectRealtime,
  context,
  disconnectRealtime,
  navigateTo,
  requestExpandedMode,
  showLoginPrompt,
  showToast,
} from '@devvit/web/client';
import type { LivePlayer } from '../shared/api';
import { pageToast } from './ui';

/** True when running inside a Reddit web view. */
export function onReddit(): boolean {
  return 'devvit' in globalThis && context !== undefined;
}

export function myUserId(): string | null {
  try {
    return context?.userId ?? null;
  } catch {
    return null;
  }
}

export function subredditName(): string | null {
  try {
    return context?.subredditName ?? null;
  } catch {
    return null;
  }
}

export function toast(text: string): void {
  if (onReddit()) {
    try {
      showToast(text);
      return;
    } catch {
      // fall through to the page toast
    }
  }
  pageToast(text);
}

export function askLogin(): void {
  if (!onReddit()) {
    pageToast('LOG IN ON REDDIT TO PLAY RANKED');
    return;
  }
  try {
    showLoginPrompt();
  } catch {
    pageToast('LOG IN ON REDDIT TO PLAY RANKED');
  }
}

export function expand(e: MouseEvent): boolean {
  if (!onReddit()) return false;
  try {
    requestExpandedMode(e, 'game');
    return true;
  } catch {
    return false;
  }
}

export function goTo(url: string): void {
  try {
    if (onReddit()) navigateTo(url);
    else window.open(url, '_blank', 'noopener');
  } catch {
    // nothing sensible to do
  }
}

/** Connects to a realtime channel; returns a disconnect function (no-op on failure). */
export function listenLive(channel: string, onPlayer: (p: LivePlayer) => void): () => void {
  if (!onReddit()) return () => undefined;
  try {
    connectRealtime<LivePlayer>({
      channel,
      onMessage: (msg) => {
        try {
          onPlayer(msg);
        } catch {
          // ignore malformed messages
        }
      },
    });
    return () => {
      try {
        disconnectRealtime(channel);
      } catch {
        // ignore
      }
    };
  } catch {
    return () => undefined;
  }
}
