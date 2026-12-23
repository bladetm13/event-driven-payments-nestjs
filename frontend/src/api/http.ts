import type { AuthSession, Problem } from '@/api/generated/models';
import { endSession, getSession, setSession } from '@/shared/stores/session-store';
import { appConfig } from '@/shared/config/app-config';

export type { Problem };

/** Thrown for every non-2xx response, so TanStack Query puts it in `error`. */
export class ApiError extends Error {
  readonly status: number;
  /** Problem Details from the backend; undefined when the body was not one (proxy error page). */
  readonly problem: Problem | undefined;

  constructor(status: number, problem: Problem | undefined) {
    super(problem?.detail ?? `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }

  /** The stable error code of the backend, for example `email_taken`. */
  get code(): string | undefined {
    return this.problem?.code;
  }
}

// Every query and mutation error is an ApiError: pages read `error.code` without narrowing.
declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
  }
}

function isProblem(value: unknown): value is Problem {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Problem).code === 'string' &&
    typeof (value as Problem).status === 'number'
  );
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  if (!(response.headers.get('content-type') ?? '').includes('json')) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

const PATH_AUTH_PREFIX = '/api/auth/';
const PATH_REFRESH = '/api/auth/refresh';
const REFRESH_LOCK = 'auth-refresh';

async function send(url: string, options: RequestInit) {
  const headers = new Headers(options.headers);
  const accessToken = getSession()?.accessToken;
  // Every operation under /api/auth/ is public, so a blocked user can still log out and the
  // backend never answers 403 account_blocked to a stale token there. A protected route under
  // this prefix must change this rule.
  if (accessToken && !url.startsWith(PATH_AUTH_PREFIX)) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  const response = await fetch(`${appConfig().API_URL}${url}`, {
    ...options,
    headers,
    credentials: 'include',
  });
  return { response, body: await parseBody(response) };
}

function toApiError(response: Response, body: unknown): ApiError {
  return new ApiError(response.status, isProblem(body) ? body : undefined);
}

async function runRefresh(): Promise<AuthSession> {
  const { response, body } = await send(PATH_REFRESH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!response.ok) throw toApiError(response, body);
  return body as AuthSession;
}

// One refresh in flight per tab: the refresh token rotates, so a second parallel call would
// look like token reuse to the backend.
let inFlight: Promise<boolean> | null = null;

/**
 * Restores the session from the refresh cookie. Resolves true and stores the session on
 * success; clears the session and resolves false on any failure.
 * The Web Locks API serializes the call across tabs when the browser has it.
 */
export function refreshAccessSession(): Promise<boolean> {
  inFlight ??= (async () => {
    try {
      const session =
        'locks' in navigator
          ? await navigator.locks.request(REFRESH_LOCK, runRefresh)
          : await runRefresh();
      setSession({ accessToken: session.accessToken, user: session.user });
      return true;
    } catch {
      endSession('refresh_failed');
      return false;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/**
 * Mutator used by every generated API call (orval.config.ts).
 * Resolves with the 2xx body and throws ApiError otherwise.
 * A 401 on a call outside `/api/auth/` triggers one refresh and one retry.
 */
export async function http<T>(url: string, options: RequestInit = {}): Promise<T> {
  let result = await send(url, options);

  if (
    result.response.status === 401 &&
    !url.startsWith(PATH_AUTH_PREFIX) &&
    (await refreshAccessSession())
  ) {
    result = await send(url, options);
  }

  if (!result.response.ok) {
    const error = toApiError(result.response, result.body);
    if (error.status === 403 && error.code === 'account_blocked') endSession('account_blocked');
    throw error;
  }
  return result.body as T;
}
