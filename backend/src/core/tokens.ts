export const DB = Symbol('DB');
export const LOGGER = Symbol('LOGGER');
export const MAILER = Symbol('MAILER');
export const ACCESS_TOKENS = Symbol('ACCESS_TOKENS');
export const APP_CONFIG = Symbol('APP_CONFIG');
export const RATE_LIMIT = Symbol('RATE_LIMIT');

// Re-exported so modules take the type from here: the lint rule keeps them off the middleware file.
export type { RateLimitFactory } from '../shared/middleware/rate-limit.js';

export type AppConfig = {
  /** Allowed browser origins. */
  origins: string[];
  /** Public base URL of the frontend. */
  frontendUrl: string;
  /** Sets the `Secure` attribute of the refresh cookie. */
  cookieSecure: boolean;
  /** Sign-up requests per IP per 15 minutes. */
  signUpRateLimit: number;
  /** Confirmation-email resend requests per IP per 15 minutes. */
  signUpResendRateLimit: number;
  /** Check-email requests per IP per minute. */
  checkEmailRateLimit: number;
};
