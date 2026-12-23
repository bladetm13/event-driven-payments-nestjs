import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import type { Logger } from '../logger.js';

const REQUEST_ID_HEADER = 'x-request-id';

/** The sign-up confirmation token is a live credential, so it must never reach the logs. */
export function redactUrl(url: string): string {
  return url.replace(/(\/sign-up\/complete\/)[^/?#]+/, '$1[redacted]');
}

/** Logs each request and sets `req.id` from `x-request-id` or a new UUID. */
export function requestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    // The container healthcheck calls /health every few seconds. Do not log it.
    autoLogging: { ignore: (req) => req.url === '/health' },
    serializers: {
      req: (req: { id: string; method: string; url: string }) => ({
        id: req.id,
        method: req.method,
        url: redactUrl(req.url),
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
    genReqId: (req, res) => {
      const incoming = req.headers[REQUEST_ID_HEADER];
      const id = typeof incoming === 'string' && incoming.length > 0 ? incoming : randomUUID();
      res.setHeader(REQUEST_ID_HEADER, id);
      return id;
    },
  });
}
