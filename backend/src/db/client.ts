import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import type { Logger } from '../shared/logger.js';
import * as schema from './schema.js';

/**
 * An idle client that loses its connection emits 'error' on the pool. Without a listener Node
 * throws it and the process dies. The pool drops the client and reconnects on the next query.
 */
export function createDb(url: string, logger?: Pick<Logger, 'warn'>) {
  const pool = new Pool({ connectionString: url, max: 10 });
  pool.on('error', (err) => {
    logger?.warn({ err }, 'Idle database client failed');
  });
  const db = drizzle({ client: pool, schema });
  return { db, pool };
}

export type Db = ReturnType<typeof createDb>['db'];
