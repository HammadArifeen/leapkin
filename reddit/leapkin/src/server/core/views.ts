import type {
  GhostsResponse,
  InitResponse,
  LeaderboardResponse,
  LeaderboardScope,
  ModeInit,
  RunMode,
} from '../../shared/api.ts';
import { dayInfo } from '../../shared/days.ts';
import { getStamps, pickGhosts } from './ghosts.ts';
import { allTimeBoardFor, bestOf, dayBoard, dayBoardFor, driftDayBoard, entryFor, topEntries } from './leaderboard.ts';
import { liveCount } from './live.ts';
import type { PostDay } from './posts.ts';
import { loadProfile, toProfile } from './profile.ts';
import { triesLeftFor, type Viewer } from './runs.ts';
import { loadStickers } from './stickers.ts';
import type { Store } from './store.ts';
import { currentStreak } from './streak.ts';

export const LEADERBOARD_SIZE = 10;

/** Drift's tries, best and top 3 for the post's day. */
const driftInit = async (store: Store, viewer: Viewer, pd: PostDay): Promise<ModeInit> => {
  const board = driftDayBoard(pd.postDay);
  const [triesLeft, bestToday, top3] = await Promise.all([
    triesLeftFor(store, viewer, pd, 'drift'),
    bestOf(store, board, viewer.userId),
    topEntries(store, board, 3),
  ]);
  return { triesLeft, bestToday, top3 };
};

/** `GET /init`. Works for logged-out viewers (username null, default profile). */
export const initData = async (
  store: Store,
  viewer: Viewer,
  pd: PostDay,
  todayPostUrl: string | null,
  now: Date
): Promise<InitResponse> => {
  const board = dayBoard(pd.postDay);
  const [profile, triesLeft, bestToday, top3, live, playedToday, stickers, drift] = await Promise.all([
    loadProfile(store, viewer.userId),
    triesLeftFor(store, viewer, pd),
    bestOf(store, board, viewer.userId),
    topEntries(store, board, 3),
    liveCount(store, pd.postDay, now.getTime()),
    store.zCard(board.board),
    loadStickers(store, viewer.userId),
    driftInit(store, viewer, pd),
  ]);
  return {
    username: viewer.username,
    snoovatarUrl: viewer.snoovatarUrl,
    today: dayInfo(pd.today),
    postDay: pd.postDay,
    isCurrentDay: pd.isCurrentDay,
    todayPostUrl,
    triesLeft,
    streak: currentStreak(profile, pd.today),
    bestToday,
    profile: toProfile(profile),
    top3,
    liveCount: live,
    playedToday,
    stickers,
    drift,
  };
};

export const parseScope = (raw: string | undefined): LeaderboardScope => (raw === 'all' ? 'all' : 'today');

/** Anything but `'drift'` (including nothing) is hop, as before modes. */
export const parseMode = (raw: unknown): RunMode => (raw === 'drift' ? 'drift' : 'hop');

/** `GET /leaderboard?scope=today|all&mode=hop|drift`: top 10 plus the viewer's own row. */
export const leaderboardView = async (
  store: Store,
  viewer: Viewer,
  pd: PostDay,
  scope: LeaderboardScope,
  mode: RunMode = 'hop'
): Promise<LeaderboardResponse> => {
  const board = scope === 'all' ? allTimeBoardFor(mode) : dayBoardFor(mode, pd.postDay);
  return {
    top: await topEntries(store, board, LEADERBOARD_SIZE),
    me: await entryFor(store, board, viewer.userId),
    total: await store.zCard(board.board),
  };
};

/** `GET /ghosts` for the post's day. */
export const ghostsView = async (store: Store, viewer: Viewer, pd: PostDay): Promise<GhostsResponse> => ({
  ghosts: await pickGhosts(store, pd.postDay, viewer.userId),
  stamps: await getStamps(store, pd.postDay),
});
