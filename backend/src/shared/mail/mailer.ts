import { createTransport } from 'nodemailer';
import type { Logger } from '../logger.js';
import { safeMailError } from './mail-error.js';

export type MailMessage = { to: string; subject: string; text: string; html: string };

/** The seam between the app and an email provider. Tests inject a memory mailer. */
export type Mailer = { send(message: MailMessage): Promise<void> };

export function createSmtpMailer({ url, from }: { url: string; from: string }): Mailer {
  // Sign-up waits for the mail server, so a hanging server must fail within about 40 seconds.
  const transport = createTransport({
    url,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return {
    async send(message) {
      await transport.sendMail({ from, ...message });
    },
  };
}

/**
 * Starts sending and does not wait for the result, so a slow or broken mail server never
 * delays or fails a request. A failure is logged without the address.
 */
export function sendInBackground(mailer: Mailer, message: MailMessage, logger: Logger): void {
  mailer.send(message).catch((err: unknown) => {
    logger.error({ err: safeMailError(err) }, 'Failed to send email');
  });
}
