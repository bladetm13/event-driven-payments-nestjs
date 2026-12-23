import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { HttpError } from '../errors.js';

export type RateLimitOptions = {
  windowMs: number;
  limit: number;
  /** Extra part of the counter key, added to the client IP. Default: the IP alone. */
  keyPart?: (req: Request) => string;
  /** Count only responses with status 400 or above. A success frees its slot. */
  failedOnly?: boolean;
};

/**
 * Memory-store rate limiter. Over the limit it throws 429 `too_many_requests`, which
 * ProblemDetailsFilter renders. Build one per `createApp` call, so tests do not share counters.
 */
export function createRateLimit({
  windowMs,
  limit,
  keyPart,
  failedOnly = false,
}: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: failedOnly,
    keyGenerator: (req) => {
      const ip = ipKeyGenerator(req.ip ?? '');
      return keyPart ? `${keyPart(req)}|${ip}` : ip;
    },
    handler: (_req, _res, next) => {
      next(new HttpError(429, 'too_many_requests', 'Too many requests. Try again later.'));
    },
  });
}

export type RateLimitFactory = (options: RateLimitOptions) => RequestHandler;

/**
 * With `off` true every limit it builds only calls `next()`: no counter, no RateLimit headers,
 * never 429. Otherwise it builds the real limit (ADR-0009).
 */
export function rateLimitFactory(off: boolean): RateLimitFactory {
  if (!off) return createRateLimit;
  return () => (_req, _res, next) => {
    next();
  };
}
