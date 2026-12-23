import type { MailMessage } from '../../../shared/mail/mailer.js';
import type { AuthRepository } from '../auth.repository.js';
import { generateOpaqueToken, hashOpaqueToken } from './opaque-token.js';

const EMAIL_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

/** Builds the sign-up confirmation email. `frontendUrl` has no trailing slash requirement. */
export function buildConfirmationEmail(params: {
  to: string;
  frontendUrl: string;
  token: string;
}): MailMessage {
  const link = `${params.frontendUrl.replace(/\/+$/, '')}/sign-up/complete/${params.token}`;
  return {
    to: params.to,
    subject: 'Confirm your email',
    text: `Open this link to confirm your email and finish signing up:\n${link}\n\nThe link is valid for 7 days.`,
    html: `<p>Open this link to confirm your email and finish signing up:</p><p><a href="${link}">${link}</a></p><p>The link is valid for 7 days.</p>`,
  };
}

/**
 * Replaces the sign-up token of the user, so the previous link stops working at once, and
 * returns the email to send. The caller sends it after the transaction commits: it waits
 * (sign-up) or does not (login).
 */
export async function issueConfirmationEmail(
  deps: { repo: AuthRepository; frontendUrl: string },
  user: { id: number; email: string },
): Promise<MailMessage | null> {
  const token = generateOpaqueToken();
  const now = Math.floor(Date.now() / 1000) * 1000;
  // Serializes parallel issuances for one user: the second waits, then replaces the first token.
  const locked = await deps.repo.lockUser(user.id);
  // Confirmed while this request waited: no link is needed.
  if (locked?.emailVerified) return null;
  await deps.repo.deleteSignUpTokensOf(user.id);
  await deps.repo.insertSignUpToken({
    userId: user.id,
    tokenHash: hashOpaqueToken(token),
    expiresAt: new Date(now + EMAIL_TOKEN_TTL_SECONDS * 1000),
  });
  return buildConfirmationEmail({
    to: user.email,
    frontendUrl: deps.frontendUrl,
    token,
  });
}
