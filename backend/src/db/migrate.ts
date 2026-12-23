// CLI entry: `yarn db:migrate` in development, `node dist/db/migrate.js` in production.
// A deploy runs it once, in a one-shot container of the new image, before the new API starts.
// The API never migrates at startup: several replicas would migrate at the same time.
import { loadMigrateEnv } from '../config/env.js';
import { createLogger } from '../shared/logger.js';
import { runMigrations } from './migrations.js';

const env = loadMigrateEnv();
const logger = createLogger(env);
const applied = await runMigrations(env.DATABASE_URL);
logger.info(applied ? 'Migrations applied' : 'No migrations found');
