// CLI entry: `yarn db:reset`. Development only: it refuses NODE_ENV=production before it connects,
// and the production build excludes src/db/dev/. It drops every table, migrates and loads the fixtures.
import { loadMigrateEnv } from '../../config/env.js';
import { createLogger } from '../../shared/logger.js';
import { refuseProduction } from './refuse-production.js';
import { resetDatabase } from './reset-database.js';

const env = loadMigrateEnv();
refuseProduction(env.NODE_ENV, 'reset the database');
const logger = createLogger(env);
await resetDatabase(env.DATABASE_URL);
logger.info('Database reset');
