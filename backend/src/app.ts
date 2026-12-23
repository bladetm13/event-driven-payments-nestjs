import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { AppModule } from './app.module.js';
import type { Db } from './db/client.js';
import { forwardingDb } from './db/test-transaction.js';
import { createOpenApiRouter } from './openapi.js';
import type { Logger } from './shared/logger.js';
import type { Mailer } from './shared/mail/mailer.js';
import { limitBodySize, translateBodyParserErrors } from './shared/middleware/body-size.js';
import { requestLogger } from './shared/middleware/request-logger.js';
import { securityHeaders } from './shared/middleware/security-headers.js';
import { createTestTransactions } from './shared/middleware/test-transactions.js';
import { PinoNestLogger } from './shared/nest/pino-nest-logger.js';
import { ProblemDetailsFilter } from './shared/nest/problem-details.filter.js';
import { allowedOrigins } from './shared/origins.js';

/** Largest accepted request body, in bytes (NFR-SEC-04). */
const MAX_BODY_BYTES = 102_400;

export type AppDeps = {
  db: Db;
  logger: Logger;
  corsOrigins: string[];
  mailer: Mailer;
  /** Public base URL of the frontend: confirmation links start with it, its origin is allowed. */
  frontendUrl: string;
  /** Sets the `Secure` attribute of the refresh cookie. */
  cookieSecure: boolean;
  /** Number of reverse proxies in front of the app (Express `trust proxy`). */
  trustProxy: number;
  /** Sign-up requests per IP per 15 minutes. Default 30. */
  signUpRateLimit?: number;
  /** Confirmation-email resend requests per IP per 15 minutes. Default 30. */
  signUpResendRateLimit?: number;
  /** Check-email requests per IP per minute. Default 60. */
  checkEmailRateLimit?: number;
  /** Turns every rate limit off (RATE_LIMITS_OFF); default false, and createTestApp never sets it. */
  rateLimitsOff?: boolean;
  /** Turns the test transaction switch on (TEST_TRANSACTIONS); default off, and createTestApp never sets it. */
  testTransactions?: { databaseUrl: string };
  /** PKCS#8 PEM (Ed25519). */
  jwtPrivateKey: string;
  /** SPKI PEM (Ed25519). */
  jwtPublicKey: string;
};

/**
 * Builds the Express instance with the global middleware, then starts Nest on it.
 * It does not listen: the caller does.
 */
export async function createApp(deps: AppDeps): Promise<Express> {
  const { logger, corsOrigins, frontendUrl, trustProxy } = deps;
  if (deps.rateLimitsOff) {
    logger.warn(
      { rateLimitsOff: true },
      'Rate limits are off: RATE_LIMITS_OFF is true. Production must never run like this.',
    );
  }
  if (deps.testTransactions) {
    logger.warn(
      { testTransactions: true },
      'Test transactions are on: TEST_TRANSACTIONS is true. Production must never run like this.',
    );
  }
  const testTransactions = deps.testTransactions
    ? createTestTransactions({ databaseUrl: deps.testTransactions.databaseUrl, logger })
    : undefined;
  const app = express();
  const origins = allowedOrigins(corsOrigins, frontendUrl);

  // Rate limits read req.ip, so it must be the client address behind the proxies.
  app.set('trust proxy', trustProxy);

  app.use(requestLogger(logger));
  app.use(securityHeaders());
  app.use(createOpenApiRouter());
  app.use(cookieParser());
  app.use(limitBodySize(MAX_BODY_BYTES));
  app.use(express.json({ limit: '100kb' }));
  app.use(translateBodyParserErrors);
  if (testTransactions) app.use(testTransactions.middleware);

  // Nest gets a database that follows the marked request, or the app database.
  const nestDeps = testTransactions
    ? { ...deps, db: forwardingDb(() => testTransactions.currentDb() ?? deps.db) }
    : deps;
  const nestApp = await NestFactory.create(
    AppModule.forRoot(nestDeps, origins),
    new ExpressAdapter(app),
    // A DI error must reject createApp, not kill the process.
    { bodyParser: false, abortOnError: false, logger: new PinoNestLogger(logger) },
  );
  nestApp.useGlobalFilters(new ProblemDetailsFilter());
  await nestApp.init();

  return app;
}
