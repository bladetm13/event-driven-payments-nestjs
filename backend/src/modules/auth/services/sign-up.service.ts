import { Inject, Injectable } from '@nestjs/common';
import { ACCESS_TOKENS, APP_CONFIG, LOGGER, MAILER, type AppConfig } from '../../../core/tokens.js';
import { HttpError } from '../../../shared/errors.js';
import type { Logger } from '../../../shared/logger.js';
import { safeMailError } from '../../../shared/mail/mail-error.js';
import { sendInBackground, type Mailer } from '../../../shared/mail/mailer.js';
import { AuthRepository } from '../auth.repository.js';
import type { SignUpBody } from '../dto/sign-up.dto.js';
import type { AccessTokens } from '../utils/access-token.js';
import { issueConfirmationEmail } from '../utils/confirmation-email.js';
import { hashOpaqueToken } from '../utils/opaque-token.js';
import { hashPassword } from '../utils/password.js';
import { openSession, type IssuedSession } from '../utils/session.js';

@Injectable()
export class SignUpService {
  constructor(
    @Inject(AuthRepository) private readonly repo: AuthRepository,
    @Inject(ACCESS_TOKENS) private readonly accessTokens: AccessTokens,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(LOGGER) private readonly logger: Logger,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async signUp(body: SignUpBody): Promise<void> {
    const passwordHash = await hashPassword(body.password);
    const message = await this.repo.transaction(async (tx) => {
      const result = await tx.insertUser({
        email: body.email,
        passwordHash,
        firstName: body.firstName,
        lastName: body.lastName,
      });
      if (!result.ok) {
        throw HttpError.conflict('email_taken', 'This email is already registered');
      }
      return issueConfirmationEmail(
        { repo: tx, frontendUrl: this.config.frontendUrl },
        result.user,
      );
    });
    // A new user is never confirmed, so there is always a message.
    if (!message) return;
    // The user and the token stay when the mail server fails: a login sends a new link.
    try {
      await this.mailer.send(message);
    } catch (err) {
      this.logger.error({ err: safeMailError(err) }, 'Failed to send confirmation email');
      throw new HttpError(503, 'email_not_sent', 'The confirmation email could not be sent');
    }
  }

  /** Always succeeds for the caller: the answer never tells whether the email is registered. */
  async resendConfirmation(email: string): Promise<void> {
    const user = await this.repo.findUserByEmail(email);
    if (!user || user.emailVerified) return;
    const message = await this.repo.transaction((tx) =>
      issueConfirmationEmail({ repo: tx, frontendUrl: this.config.frontendUrl }, user),
    );
    // Null: the email was confirmed while the request waited for the lock.
    if (message) sendInBackground(this.mailer, message, this.logger);
  }

  async completeSignUp(token: string): Promise<IssuedSession> {
    return this.repo.transaction(async (tx) => {
      const row = await tx.findActiveSignUpToken(hashOpaqueToken(token), new Date());
      if (!row) throw HttpError.notFound('The link is invalid, expired or already used');
      // Lock the user before any token row, as issueConfirmationEmail does: the same order
      // in both paths cannot deadlock.
      const user = await tx.lockUser(row.userId);
      // Deleting this very row makes the link single-use. If a parallel request used or
      // revoked it first, nothing is deleted and this one is a miss too.
      const used = await tx.deleteUserToken(row.id);
      if (used !== 1) throw HttpError.notFound('The link is invalid, expired or already used');
      await tx.deleteSignUpTokensOf(row.userId);
      if (!user) throw HttpError.notFound('The link is invalid, expired or already used');
      // The throw rolls the transaction back: the link stays valid and the email unconfirmed.
      if (user.blocked) throw new HttpError(403, 'account_blocked', 'Your account is blocked');
      await tx.markEmailVerified(user.id);
      return openSession({ repo: tx, accessTokens: this.accessTokens }, user, false);
    });
  }
}
