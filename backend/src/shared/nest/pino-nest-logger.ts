import type { LoggerService } from '@nestjs/common';
import type { Logger } from '../logger.js';

type Level = 'trace' | 'debug' | 'warn' | 'error' | 'fatal';

/**
 * Sends Nest's own log lines to pino. Nest's `log` is startup chatter, so it goes to `debug`;
 * the app logs its own `Server started` at `info`.
 */
export class PinoNestLogger implements LoggerService {
  constructor(private readonly logger: Logger) {}

  log(message: unknown, ...optional: unknown[]): void {
    this.write('debug', message, optional);
  }

  error(message: unknown, ...optional: unknown[]): void {
    this.write('error', message, optional);
  }

  warn(message: unknown, ...optional: unknown[]): void {
    this.write('warn', message, optional);
  }

  debug(message: unknown, ...optional: unknown[]): void {
    this.write('debug', message, optional);
  }

  verbose(message: unknown, ...optional: unknown[]): void {
    this.write('trace', message, optional);
  }

  fatal(message: unknown, ...optional: unknown[]): void {
    this.write('fatal', message, optional);
  }

  /** Nest passes the logger context (a class name) as the last string argument. */
  private write(level: Level, message: unknown, optional: unknown[]): void {
    const last = optional.at(-1);
    const context = typeof last === 'string' ? last : undefined;
    const text = typeof message === 'string' ? message : String(message);
    const err = [message, ...optional].find((item) => item instanceof Error);
    this.logger[level]({ context, ...(err && { err }) }, text);
  }
}
