import { session } from './session';
import type {
  Answer, AuthOutcome, Ball, Bucket, ChatMessage, CommentaryLine, HomeFeed, InningsSummary, LeaderboardData, Match,
  MatchSummary, Outcome, OverRef, Prediction,
} from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** Machine-readable, such as RATE_LIMITED. NETWORK when there was no answer at all. */
    readonly code: string,
    message: string,
    /** Problems with single form fields, by field name. */
    readonly fields: Record<string, string> = {},
    readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function send(path: string, body?: unknown): Promise<Response> {
  const token = session.get()?.token;
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  let response: Response;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
  }
  if (response.ok) {
    return response;
  }
  const problem = (await response.json().catch(() => ({}))) as {
    error?: string; message?: string; fields?: Record<string, string>; retryAfterMs?: number;
  };
  if (problem.error === 'SIGN_IN_REQUIRED' && token) {
    session.set(null);
    throw new ApiError(401, 'SESSION_EXPIRED', 'Your session has ended. Sign in again to go on.');
  }
  throw new ApiError(
    response.status,
    problem.error ?? 'UNKNOWN',
    problem.message ?? 'Something went wrong on the server. Try again in a moment.',
    problem.fields,
    problem.retryAfterMs ?? null,
  );
}

async function json<T>(path: string, body?: unknown): Promise<T> {
  return (await send(path, body)).json() as Promise<T>;
}

const match = (id: string) => `/api/matches/${encodeURIComponent(id)}`;

export const api = {
  signUp: (details: { name: string; email: string; password: string; dialCode: string; mobile: string; country: string }) =>
    json<AuthOutcome>('/api/auth/signup', details),
  logIn: (email: string, password: string) => json<AuthOutcome>('/api/auth/login', { email, password }),
  verify: (email: string, emailCode: string, mobileCode: string) =>
    json<AuthOutcome>('/api/auth/verify', { email, emailCode, mobileCode }),
  resend: (email: string) => json<AuthOutcome>('/api/auth/resend', { email }),

  matches: async () => (await json<{ matches: MatchSummary[] }>('/api/matches')).matches,
  home: () => json<HomeFeed>('/api/home'),
  match: (id: string) => json<Match>(match(id)),
  balls: async (id: string, since: number) => {
    const response = await send(`${match(id)}/balls?since=${since}`);
    const { balls } = (await response.json()) as { balls: Ball[] };
    return { balls, hasMore: response.headers.get('X-Has-More') === 'true' };
  },
  commentary: async (id: string, since: number) =>
    (await json<{ commentary: CommentaryLine[] }>(`${match(id)}/commentary?since=${since}`)).commentary,
  summaries: async (id: string) => (await json<{ summaries: InningsSummary[] }>(`${match(id)}/summaries`)).summaries,

  predict: (id: string, over: OverRef, bucket: Bucket) =>
    json<Prediction>(`${match(id)}/predictions`, { ...over, bucket }),
  myPredictions: async (id: string) =>
    (await json<{ predictions: Prediction[] }>(`${match(id)}/predictions/me`)).predictions,
  leaderboard: (id: string) => json<LeaderboardData>(`${match(id)}/leaderboard`),

  chat: async (id: string) => (await json<{ messages: ChatMessage[] }>(`${match(id)}/chat`)).messages,
  postChat: (id: string, text: string) => json<ChatMessage>(`${match(id)}/chat`, { text }),
  ask: (id: string, question: string) => json<Answer>(`${match(id)}/ask`, { question }),

  simulate: (id: string, outcome: Outcome) =>
    json<{ balls: Ball[] }>(`${match(id)}/simulate`, { count: 1, outcome }),

  pushSubscribe: (matchId: string, subscription: PushSubscriptionJSON) =>
    json<{ status: string }>('/api/push/subscribe', {
      endpoint: subscription.endpoint,
      matchId,
      keys: subscription.keys,
    }),
  pushUnsubscribe: (endpoint: string) =>
    json<{ status: string }>('/api/push/unsubscribe', { endpoint }),
};
