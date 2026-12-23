import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { DB } from '../../core/tokens.js';
import type { Db } from '../../db/client.js';
import { isDuplicateKeyError } from '../../db/errors.js';
import { users, type NewUserRow, type UserRow } from '../users/user.entity.js';
import { refreshTokens, type RefreshTokenRow } from './entities/refresh-token.entity.js';
import { userTokens, type UserTokenRow } from './entities/user-token.entity.js';

type Transaction = Parameters<Parameters<Db['transaction']>[0]>[0];
type Executor = Db | Transaction;

type InsertUserResult = { ok: true; user: UserRow } | { ok: false; reason: 'email_taken' };

type NewRefreshToken = {
  userId: number;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  rememberMe: boolean;
};

/** All SQL of the auth feature. A transaction gets its own instance bound to it. */
@Injectable()
export class AuthRepository {
  constructor(@Inject(DB) private readonly executor: Executor) {}

  /** Runs `work` in one transaction with a repository bound to it. */
  transaction<T>(work: (repo: AuthRepository) => Promise<T>): Promise<T> {
    const executor = this.executor;
    if ('rollback' in executor) {
      // Already inside a transaction: join it.
      return work(this);
    }
    return executor.transaction((tx) => work(new AuthRepository(tx)));
  }

  /**
   * Row lock until the end of the surrounding transaction. Returns the whole row as it is
   * after the lock, or undefined for a missing user.
   */
  async lockUser(id: number): Promise<UserRow | undefined> {
    const [row] = await this.executor.select().from(users).where(eq(users.id, id)).for('update');
    return row;
  }

  /** Reads only the flag: callers on a hot path must not load the password hash. */
  async findBlockedFlag(id: number): Promise<boolean | undefined> {
    const [row] = await this.executor
      .select({ blocked: users.blocked })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row?.blocked;
  }

  async insertUser(values: NewUserRow): Promise<InsertUserResult> {
    try {
      const [user] = await this.executor.insert(users).values(values).returning();
      if (!user) throw new Error('User not inserted');
      return { ok: true, user };
    } catch (err) {
      if (isDuplicateKeyError(err)) return { ok: false, reason: 'email_taken' };
      throw err;
    }
  }

  async findUserByEmail(email: string): Promise<UserRow | undefined> {
    const [row] = await this.executor.select().from(users).where(eq(users.email, email)).limit(1);
    return row;
  }

  async markEmailVerified(userId: number): Promise<void> {
    await this.executor.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
  }

  async insertSignUpToken(params: {
    userId: number;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.executor.insert(userTokens).values({ ...params, type: 'sign_up' });
  }

  async findActiveSignUpToken(tokenHash: string, now: Date): Promise<UserTokenRow | undefined> {
    const [row] = await this.executor
      .select()
      .from(userTokens)
      .where(
        and(
          eq(userTokens.tokenHash, tokenHash),
          eq(userTokens.type, 'sign_up'),
          gt(userTokens.expiresAt, now),
        ),
      )
      .limit(1);
    return row;
  }

  /** Returns 1 only for the caller that deleted the row. */
  async deleteUserToken(id: number): Promise<number> {
    const result = await this.executor.delete(userTokens).where(eq(userTokens.id, id));
    return result.rowCount ?? 0;
  }

  /** Returns how many rows were deleted. */
  async deleteSignUpTokensOf(userId: number): Promise<number> {
    const result = await this.executor
      .delete(userTokens)
      .where(and(eq(userTokens.userId, userId), eq(userTokens.type, 'sign_up')));
    return result.rowCount ?? 0;
  }

  async insertRefreshToken(values: NewRefreshToken): Promise<number> {
    const [inserted] = await this.executor
      .insert(refreshTokens)
      .values(values)
      .returning({ id: refreshTokens.id });
    if (!inserted) throw new Error('Refresh token not inserted');
    return inserted.id;
  }

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRow | undefined> {
    const [row] = await this.executor
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);
    return row;
  }

  /** Conditional update: true only for the one caller that revoked a still active token. */
  async revokeRefreshToken(id: number, now: Date): Promise<boolean> {
    const result = await this.executor
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.revokedAt)));
    return result.rowCount === 1;
  }

  async setReplacedBy(id: number, replacedBy: number): Promise<void> {
    await this.executor.update(refreshTokens).set({ replacedBy }).where(eq(refreshTokens.id, id));
  }

  async revokeFamily(familyId: string, now: Date): Promise<void> {
    await this.executor
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
  }

  /** Ends every session of the user, in every family. Rows already revoked keep their date. */
  async revokeAllRefreshTokensOf(userId: number, now: Date): Promise<void> {
    await this.executor
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }
}
