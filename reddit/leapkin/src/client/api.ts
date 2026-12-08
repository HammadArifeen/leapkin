// Typed wrappers for Contract B (`/api/*`). Every call has a 4 s timeout.
// `?mock=1` in the page URL swaps in the in-memory mock server (mock.ts).

import type {
  CharacterId,
  GhostsResponse,
  InitResponse,
  LeaderboardResponse,
  LeaderboardScope,
  LiveRequest,
  LiveResponse,
  PlayerStats,
  Profile,
  RunFinishRequest,
  RunFinishResponse,
  RunMode,
  RunStartRequest,
  RunStartResponse,
  ShareRequest,
  ShareResponse,
} from '../shared/api';
import { ApiFailure } from './errors';
import { mockApi } from './mock';

export const TIMEOUT_MS = 4000;

const params = new URLSearchParams(window.location.search);
export const MOCK = params.has('mock') && params.get('mock') !== '0';

export { ApiFailure };

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const init: RequestInit = { method, signal: ctrl.signal, credentials: 'same-origin' };
    if (body !== undefined) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    let res: Response;
    try {
      res = await fetch(`/api${path}`, init);
    } catch (err) {
      throw new ApiFailure(0, ctrl.signal.aborted ? 'timeout' : String(err));
    }
    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try {
        const errBody: unknown = await res.json();
        if (typeof errBody === 'object' && errBody !== null && 'error' in errBody && typeof errBody.error === 'string') {
          message = errBody.error;
        }
      } catch {
        // keep the status text
      }
      throw new ApiFailure(res.status, message);
    }
    const data: T = await res.json();
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

export type Api = {
  init(): Promise<InitResponse>;
  runStart(practice: boolean, mode: RunMode): Promise<RunStartResponse>;
  runFinish(req: RunFinishRequest): Promise<RunFinishResponse>;
  leaderboard(scope: LeaderboardScope, mode: RunMode): Promise<LeaderboardResponse>;
  ghosts(): Promise<GhostsResponse>;
  profile(character: CharacterId): Promise<Profile>;
  live(req: LiveRequest): Promise<LiveResponse>;
  share(req: ShareRequest): Promise<ShareResponse>;
  /** The public card behind a leaderboard row. */
  player(name: string, mode: RunMode): Promise<PlayerStats>;
};

const realApi: Api = {
  init: (): Promise<InitResponse> => call('GET', '/init'),
  runStart: (practice: boolean, mode: RunMode): Promise<RunStartResponse> => {
    const body: RunStartRequest = { practice, mode };
    return call('POST', '/run/start', body);
  },
  runFinish: (req: RunFinishRequest): Promise<RunFinishResponse> => call('POST', '/run/finish', req),
  leaderboard: (scope: LeaderboardScope, mode: RunMode): Promise<LeaderboardResponse> =>
    call('GET', `/leaderboard?scope=${scope}&mode=${mode}`),
  ghosts: (): Promise<GhostsResponse> => call('GET', '/ghosts'),
  profile: (character: CharacterId): Promise<Profile> => call('POST', '/profile', { character }),
  live: (req: LiveRequest): Promise<LiveResponse> => call('POST', '/live', req),
  share: (req: ShareRequest): Promise<ShareResponse> => call('POST', '/share', req),
  player: (name: string, mode: RunMode): Promise<PlayerStats> =>
    call('GET', `/player?name=${encodeURIComponent(name)}&mode=${mode}`),
};

export const api: Api = MOCK ? mockApi : realApi;
