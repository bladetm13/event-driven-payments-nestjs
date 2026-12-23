import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { HttpError } from '../errors.js';

type Location = 'body' | 'query' | 'params';

function locationOf(metadata: ArgumentMetadata): Location {
  switch (metadata.type) {
    case 'body':
      return 'body';
    case 'query':
      return 'query';
    case 'param':
      return 'params';
    default:
      throw new Error(`ZodValidationPipe does not support a "${metadata.type}" parameter`);
  }
}

/**
 * Validates and parses a whole request part: `@Body(pipe)`, `@Query(pipe)` or `@Param(pipe)`.
 * Failure throws HttpError 400 with code `validation_failed` and the Zod issues.
 */
export class ZodValidationPipe<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown, metadata: ArgumentMetadata): z.output<S> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;

    const location = locationOf(metadata);
    throw HttpError.badRequest('validation_failed', 'Request validation failed', {
      issues: result.error.issues.map((issue) => ({
        location,
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
}
