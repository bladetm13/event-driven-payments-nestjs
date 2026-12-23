import { readFileSync } from 'node:fs';
import { apiReference } from '@scalar/express-api-reference';
import { Router } from 'express';
import { parse } from 'yaml';
import { CONTRACT_FILE } from './contract-file.js';

/**
 * Serves the API contract as JSON (/openapi.json) and as interactive docs (/api-doc).
 * Security headers come from `securityHeaders()`, which runs before this router.
 */
export function createOpenApiRouter(): Router {
  const document = parse(readFileSync(CONTRACT_FILE, 'utf8')) as unknown;
  const router = Router();

  router.get('/openapi.json', (_req, res) => {
    res.json(document);
  });

  router.use('/api-doc', apiReference({ url: '/openapi.json' }));

  return router;
}
