import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from '../errors.js';

type BodyParserError = Error & { type: string; status: number };

function isBodyParserError(err: unknown): err is BodyParserError {
  return err instanceof Error && 'type' in err && 'status' in err;
}

/**
 * Refuses a request whose `Content-Length` is over the limit, whatever its type,
 * before the body is read.
 */
export function limitBodySize(maxBytes: number): RequestHandler {
  return (req, _res, next) => {
    const length = Number(req.headers['content-length']);
    if (Number.isFinite(length) && length > maxBytes) {
      throw new HttpError(413, 'payload_too_large', 'Request body is too large');
    }
    next();
  };
}

/**
 * Turns body-parser errors into HttpError. Keep it an Express error middleware right after
 * the JSON parser: it must run before Nest maps a raw SyntaxError itself.
 */
export const translateBodyParserErrors: ErrorRequestHandler = (err, _req, _res, next) => {
  if (isBodyParserError(err)) {
    if (err.type === 'entity.parse.failed') {
      next(HttpError.badRequest('invalid_json', 'Request body is not valid JSON'));
      return;
    }
    if (err.type === 'entity.too.large') {
      next(new HttpError(413, 'payload_too_large', 'Request body is too large'));
      return;
    }
    if (err.status >= 400 && err.status < 500) {
      next(new HttpError(err.status, 'bad_request', err.message));
      return;
    }
  }
  next(err);
};
