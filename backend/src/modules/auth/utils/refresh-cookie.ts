import type { Response } from 'express';

const REFRESH_COOKIE = 'refresh_token';

// Host-only (no Domain) and scoped to the auth endpoints, so the browser sends it nowhere else.
function options(secure: boolean, maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure,
    sameSite: 'strict' as const,
    path: '/api/auth',
    // Express takes milliseconds and writes whole seconds into Max-Age.
    maxAge: maxAgeSeconds * 1000,
  };
}

/** `maxAgeSeconds` is the time left until the token family expires. */
export function setRefreshCookie(
  res: Response,
  token: string,
  maxAgeSeconds: number,
  secure: boolean,
): void {
  res.cookie(REFRESH_COOKIE, token, options(secure, maxAgeSeconds));
}

export function readRefreshCookie(req: { cookies?: unknown }): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** Clears with `Max-Age=0`, so the attributes match the cookie that is being removed. */
export function clearRefreshCookie(res: Response, secure: boolean): void {
  res.cookie(REFRESH_COOKIE, '', options(secure, 0));
}
