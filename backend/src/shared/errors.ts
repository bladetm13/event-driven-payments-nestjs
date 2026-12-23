import { STATUS_CODES } from 'node:http';

export type ProblemExtensions = Record<string, unknown>;

/**
 * The only error class that maps to an HTTP response.
 * ProblemDetailsFilter renders it as RFC 9457 Problem Details.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly extensions: ProblemExtensions;

  constructor(status: number, code: string, detail?: string, extensions: ProblemExtensions = {}) {
    super(detail ?? STATUS_CODES[status] ?? 'Error');
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.extensions = extensions;
  }

  static badRequest(code: string, detail?: string, extensions?: ProblemExtensions): HttpError {
    return new HttpError(400, code, detail, extensions);
  }

  static notFound(detail?: string): HttpError {
    return new HttpError(404, 'not_found', detail);
  }

  static conflict(code: string, detail?: string): HttpError {
    return new HttpError(409, code, detail);
  }
}
