import { Inject, Injectable } from '@nestjs/common';
import { ACCESS_TOKENS, APP_CONFIG, LOGGER, MAILER, type AppConfig } from '../../../core/tokens.js';
import { HttpError } from '../../../shared/errors.js';
import type { Logger } from '../../../shared/logger.js';
import { sendInBackground, type Mailer, type MailMessage } from '../../../shared/mail/mailer.js';
import { AuthRepository } from '../auth.repository.js';
import type { LoginBody } from '../dto/login.dto.js';
import type { AccessTokens } from '../utils/access-token.js';
import { issueConfirmationEmail } from '../utils/confirmation-email.js';
import { hashOpaqueToken } from '../utils/opaque-token.js';
import { verifyDummyPassword, verifyPassword } from '../utils/password.js';
import { openSession, rotateSession, type IssuedSession } from '../utils/session.js';

type LoginOutcome =
  | { kind: 'invalid_credentials' }
  | { kind: 'blocked' }
  | { kind: 'unverified'; message: MailMessage }
  | { kind: 'session'; session: IssuedSession };

type RefreshOutcome =
  { kind: 'invalid' } | { kind: 'blocked' } | { kind: 'session'; session: IssuedSession };

function invalidRefreshToken(): HttpError {
  return new HttpError(401, 'invalid_refresh_token', 'Refresh token is invalid');
}

function invalidCredentials(): HttpError {
  return new HttpError(401, 'invalid_credentials', 'Invalid email or password');
}

@Injectable()
export class SessionService {
  constructor(
    @Inject(AuthRepository) private readonly repo: AuthRepository,
    @Inject(ACCESS_TOKENS) private readonly accessTokens: AccessTokens,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(LOGGER) private readonly logger: Logger,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * Order matters: the password is checked first, so the status of an account is never
   * revealed to someone who does not know its password.
   */
  async login(body: LoginBody): Promise<IssuedSession> {
    const user = await this.repo.findUserByEmail(body.email);
    if (!user) {
      await verifyDummyPassword(body.password);
      throw invalidCredentials();
    }
    if (!(await verifyPassword(user.passwordHash, body.password))) throw invalidCredentials();
    // The state after the lock decides, not the first read: a block or a confirmation that
    // committed during the password check or while this request waited is seen here.
    // Results leave the transaction as values: a throw inside would roll back the new link.
    const outcome = await this.repo.transaction(async (tx): Promise<LoginOutcome> => {
      const locked = await tx.lockUser(user.id);
      if (!locked) return { kind: 'invalid_credentials' };
      if (locked.blocked) return { kind: 'blocked' };
      if (!locked.emailVerified) {
        const message = await issueConfirmationEmail(
          { repo: tx, frontendUrl: this.config.frontendUrl },
          locked,
        );
        if (message) return { kind: 'unverified', message };
      }
      const session = await openSession(
        { repo: tx, accessTokens: this.accessTokens },
        locked,
        body.rememberMe,
      );
      return { kind: 'session', session };
    });
    switch (outcome.kind) {
      case 'invalid_credentials':
        throw invalidCredentials();
      case 'blocked':
        throw new HttpError(401, 'user_blocked', 'Your account is blocked');
      case 'unverified':
        sendInBackground(this.mailer, outcome.message, this.logger);
        throw new HttpError(
          401,
          'user_email_unverified',
          'Confirm your email. A new confirmation link was sent',
        );
      case 'session':
        return outcome.session;
    }
  }

  /** `token` is the plain refresh cookie value, or undefined without a cookie. */
  async refresh(token: string | undefined): Promise<IssuedSession> {
    if (!token) {
      throw new HttpError(401, 'missing_refresh_token', 'Refresh token is required');
    }
    const now = new Date();
    const tokenHash = hashOpaqueToken(token);
    const first = await this.repo.findRefreshTokenByHash(tokenHash);
    if (!first) throw invalidRefreshToken();
    // Lock order everywhere: the user row first, then the token rows. The revocations must
    // commit, so the outcome leaves the transaction as a value and the 401 is thrown after it.
    const outcome = await this.repo.transaction(async (tx): Promise<RefreshOutcome> => {
      const user = await tx.lockUser(first.userId);
      const row = await tx.findRefreshTokenByHash(tokenHash);
      if (!row) return { kind: 'invalid' };
      if (row.revokedAt) {
        // A revoked token was presented again: assume it leaked and end the whole family.
        await tx.revokeFamily(row.familyId, now);
        return { kind: 'invalid' };
      }
      if (row.expiresAt <= now) return { kind: 'invalid' };
      if (!user) return { kind: 'invalid' };
      if (user.blocked) {
        await tx.revokeAllRefreshTokensOf(row.userId, now);
        return { kind: 'blocked' };
      }
      const rotated = await rotateSession(
        { repo: tx, accessTokens: this.accessTokens },
        row,
        user,
        now,
      );
      if (!rotated.ok) {
        await tx.revokeFamily(row.familyId, now);
        return { kind: 'invalid' };
      }
      return { kind: 'session', session: rotated.session };
    });
    if (outcome.kind === 'invalid') throw invalidRefreshToken();
    if (outcome.kind === 'blocked') {
      throw new HttpError(401, 'user_blocked', 'Your account is blocked');
    }
    return outcome.session;
  }

  /** Idempotent: an absent or unknown token is not an error. */
  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    const tokenHash = hashOpaqueToken(token);
    const first = await this.repo.findRefreshTokenByHash(tokenHash);
    if (!first) return;
    // The family of a token never changes, so the first read is enough after the lock.
    await this.repo.transaction(async (tx) => {
      await tx.lockUser(first.userId);
      await tx.revokeFamily(first.familyId, new Date());
    });
  }
}
