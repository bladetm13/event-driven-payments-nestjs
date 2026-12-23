import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createDb } from './db/client.js';
import { createLogger } from './shared/logger.js';
import { createSmtpMailer } from './shared/mail/mailer.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const env = loadEnv();
const logger = createLogger(env);
const { db, pool } = createDb(env.DATABASE_URL, logger);
const app = await createApp({
  db,
  logger,
  corsOrigins: env.CORS_ORIGINS,
  mailer: createSmtpMailer({ url: env.SMTP_URL, from: env.MAIL_FROM }),
  frontendUrl: env.FRONTEND_URL,
  cookieSecure: env.COOKIE_SECURE,
  trustProxy: env.TRUST_PROXY,
  signUpRateLimit: env.SIGN_UP_RATE_LIMIT,
  signUpResendRateLimit: env.SIGN_UP_RESEND_RATE_LIMIT,
  checkEmailRateLimit: env.CHECK_EMAIL_RATE_LIMIT,
  rateLimitsOff: env.RATE_LIMITS_OFF,
  testTransactions: env.TEST_TRANSACTIONS ? { databaseUrl: env.DATABASE_URL } : undefined,
  jwtPrivateKey: env.JWT_PRIVATE_KEY,
  jwtPublicKey: env.JWT_PUBLIC_KEY,
});

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'Server started');
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down');

  setTimeout(() => {
    logger.error('Shutdown timed out, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  server.close((err) => {
    if (err) logger.error({ err }, 'HTTP server close failed');
    pool.end().then(
      () => process.exit(err ? 1 : 0),
      (poolErr: unknown) => {
        logger.error({ err: poolErr }, 'Database pool close failed');
        process.exit(1);
      },
    );
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
