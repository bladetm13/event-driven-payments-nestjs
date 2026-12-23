import type { RequestHandler } from 'express';
import helmet from 'helmet';

const defaultHeaders = helmet();

// The docs page loads its UI bundle from the jsDelivr CDN.
const docsHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
      styleSrc: [
        "'self'",
        "'unsafe-inline'",
        'https://cdn.jsdelivr.net',
        'https://fonts.googleapis.com',
      ],
      fontSrc: ["'self'", 'data:', 'https://cdn.jsdelivr.net', 'https://fonts.gstatic.com'],
      connectSrc: ["'self'"],
    },
  },
});

/** Case-insensitive, like the Express route of the docs page. */
function isDocsPath(path: string): boolean {
  const lower = path.toLowerCase();
  return lower === '/api-doc' || lower.startsWith('/api-doc/');
}

/** Helmet on every response; the looser content security policy only on `/api-doc`. */
export function securityHeaders(): RequestHandler {
  return (req, res, next) => {
    (isDocsPath(req.path) ? docsHeaders : defaultHeaders)(req, res, next);
  };
}
