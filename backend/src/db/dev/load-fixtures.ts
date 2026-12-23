// CLI entry: `yarn db:fixtures`. Development only: it refuses NODE_ENV=production before it connects,
// and the production build excludes src/db/dev/. A second run sets the demo users back.
import { loadMigrateEnv } from '../../config/env.js';
import { createLogger } from '../../shared/logger.js';
import { createDb } from '../client.js';
import { DEMO_USERS, loadFixtures } from './fixtures.js';
import { refuseProduction } from './refuse-production.js';

const env = loadMigrateEnv();
refuseProduction(env.NODE_ENV, 'load the fixtures');
const logger = createLogger(env);
const { db, pool } = createDb(env.DATABASE_URL, logger);
try {
  await loadFixtures(db);
  logger.info({ users: DEMO_USERS.length }, 'Fixtures loaded');
} finally {
  await pool.end();
}
