import type { RequestHandler } from 'express';
import { HttpError } from '../errors.js';

/**
 * Refuses a request whose `Origin` header is present and not in the allowlist.
 * A request without `Origin` passes: a non-browser client cannot be a CSRF victim.
 */
export function requireAllowedOrigin(origins: string[]): RequestHandler {
  return (req, _res, next) => {
    const origin = req.headers.origin;
    if (origin !== undefined && !origins.includes(origin)) {
      throw new HttpError(403, 'origin_not_allowed', 'Origin is not allowed');
    }
    next();
  };
}

/**
 * Requires `Content-Type: application/json`. A browser must send a CORS preflight for this
 * type on a cross-origin request, so a plain cross-site form cannot reach the endpoint.
 */
export const requireJsonContentType: RequestHandler = (req, _res, next) => {
  const mediaType = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase();
  if (mediaType !== 'application/json') {
    throw new HttpError(415, 'unsupported_media_type', 'Content-Type must be application/json');
  }
  next();
};
