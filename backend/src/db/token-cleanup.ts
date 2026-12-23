import { lte, sql } from 'drizzle-orm';
import { refreshTokens } from '../modules/auth/entities/refresh-token.entity.js';
import { userTokens } from '../modules/auth/entities/user-token.entity.js';
import type { Db } from './client.js';

type TokenCleanupResult = { refreshTokens: number; emailTokens: number };

/**
 * Deletes the token rows whose expiry has passed. The database clock decides.
 * A refresh token is deleted revoked or not. The auth service already deletes a used email token.
 * The two statements are separate: a failure between them leaves rows for the next run.
 */
export async function deleteExpiredTokens(db: Db): Promise<TokenCleanupResult> {
  const refresh = await db.delete(refreshTokens).where(lte(refreshTokens.expiresAt, sql`now()`));
  const email = await db.delete(userTokens).where(lte(userTokens.expiresAt, sql`now()`));
  return { refreshTokens: refresh.rowCount ?? 0, emailTokens: email.rowCount ?? 0 };
}
