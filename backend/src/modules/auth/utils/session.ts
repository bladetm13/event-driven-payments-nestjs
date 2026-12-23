import { randomUUID } from 'node:crypto';
import { toUserDto, type UserDto } from '../../users/dto/user.dto.js';
import type { UserRow } from '../../users/user.entity.js';
import type { AuthRepository } from '../auth.repository.js';
import type { RefreshTokenRow } from '../entities/refresh-token.entity.js';
import type { AccessTokens } from './access-token.js';
import { generateOpaqueToken, hashOpaqueToken } from './opaque-token.js';

const REFRESH_TTL_SECONDS = 12 * 60 * 60;
const REMEMBER_ME_TTL_SECONDS = 365 * 24 * 60 * 60;

export type IssuedSession = {
  accessToken: string;
  user: UserDto;
  /** The plain refresh token. Only its hash is stored. Goes into the cookie only. */
  refreshToken: string;
  /** Whole seconds until the token family expires: the cookie `Max-Age`. */
  maxAge: number;
};

export type SessionDeps = { repo: AuthRepository; accessTokens: AccessTokens };

/** Whole seconds only, so the cookie lives exactly the TTL. */
function wholeSeconds(date: Date): Date {
  return new Date(Math.floor(date.getTime() / 1000) * 1000);
}

/** Seconds from `now` until `expiresAt`, rounded up and never negative. */
export function secondsUntil(expiresAt: Date, now: Date): number {
  return Math.max(0, Math.ceil((expiresAt.getTime() - now.getTime()) / 1000));
}

/** Starts a new token family at login: absolute expiry, 12 hours or 1 year with rememberMe. */
export async function openSession(
  { repo, accessTokens }: SessionDeps,
  user: UserRow,
  rememberMe: boolean,
  now: Date = new Date(),
): Promise<IssuedSession> {
  const ttl = rememberMe ? REMEMBER_ME_TTL_SECONDS : REFRESH_TTL_SECONDS;
  const expiresAt = new Date(wholeSeconds(now).getTime() + ttl * 1000);
  const refreshToken = generateOpaqueToken();
  await repo.insertRefreshToken({
    userId: user.id,
    familyId: randomUUID(),
    tokenHash: hashOpaqueToken(refreshToken),
    expiresAt,
    rememberMe,
  });
  const accessToken = await accessTokens.sign({ userId: user.id, roles: user.roles });
  return {
    accessToken,
    user: toUserDto(user),
    refreshToken,
    maxAge: secondsUntil(expiresAt, now),
  };
}

export type RotateResult = { ok: true; session: IssuedSession } | { ok: false };

/**
 * Replaces an active refresh token by a new one of the same family. The family keeps its
 * absolute expiry. `ok: false` means another request used the token first: that is reuse.
 */
export async function rotateSession(
  { repo, accessTokens }: SessionDeps,
  current: RefreshTokenRow,
  user: UserRow,
  now: Date = new Date(),
): Promise<RotateResult> {
  const refreshToken = generateOpaqueToken();
  const rotated = await repo.transaction(async (tx) => {
    // Conditional update: of two parallel requests with the same token only one wins.
    if (!(await tx.revokeRefreshToken(current.id, now))) return false;
    const newId = await tx.insertRefreshToken({
      userId: current.userId,
      familyId: current.familyId,
      tokenHash: hashOpaqueToken(refreshToken),
      expiresAt: current.expiresAt,
      rememberMe: current.rememberMe,
    });
    await tx.setReplacedBy(current.id, newId);
    return true;
  });
  if (!rotated) return { ok: false };
  const accessToken = await accessTokens.sign({ userId: user.id, roles: user.roles });
  return {
    ok: true,
    session: {
      accessToken,
      user: toUserDto(user),
      refreshToken,
      maxAge: secondsUntil(current.expiresAt, now),
    },
  };
}
