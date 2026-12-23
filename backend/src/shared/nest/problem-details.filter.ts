import { STATUS_CODES } from 'node:http';
import {
  Catch,
  HttpException,
  NotFoundException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { HttpError, type ProblemExtensions } from '../errors.js';

type Problem = { status: number; code: string; detail: string; extensions: ProblemExtensions };

function snakeCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function toProblem(exception: unknown, req: Request): Problem {
  if (exception instanceof HttpError) {
    return {
      status: exception.status,
      code: exception.code,
      detail: exception.message,
      extensions: exception.extensions,
    };
  }
  if (exception instanceof NotFoundException) {
    return {
      status: 404,
      code: 'not_found',
      detail: `Route ${req.method} ${req.path} does not exist`,
      extensions: {},
    };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return {
      status,
      code: snakeCase(STATUS_CODES[status] ?? 'error'),
      detail: exception.message,
      extensions: {},
    };
  }
  req.log.error({ err: exception }, 'Unhandled error');
  return { status: 500, code: 'internal_error', detail: 'Unexpected error', extensions: {} };
}

/** Renders every error as RFC 9457 Problem Details. Body-parser errors never reach it raw. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const { status, code, detail, extensions } = toProblem(exception, req);

    res
      .status(status)
      .type('application/problem+json')
      .json({
        type: 'about:blank',
        title: STATUS_CODES[status] ?? 'Error',
        status,
        detail,
        instance: req.originalUrl,
        code,
        ...extensions,
      });
  }
}
