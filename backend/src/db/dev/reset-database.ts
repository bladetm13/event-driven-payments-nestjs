import { sql } from 'drizzle-orm';
import { createDb } from '../client.js';
import { runMigrations } from '../migrations.js';
import { deleteExpiredTokens } from '../token-cleanup.js';
import { loadFixtures } from './fixtures.js';

/**
 * Drops the schemas public and drizzle (every table, enum and the migration log), migrates,
 * loads the fixtures and runs the token cleanup. Not TRUNCATE: it keeps tables outside the
 * migrations. Not DROP DATABASE: it fails while the dev API holds connections.
 */
export async function resetDatabase(databaseUrl: string): Promise<void> {
  const first = createDb(databaseUrl);
  try {
    await first.db.transaction(async (tx) => {
      await tx.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
      await tx.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`);
      await tx.execute(sql`CREATE SCHEMA public`);
    });
  } finally {
    await first.pool.end();
  }

  await runMigrations(databaseUrl);

  const second = createDb(databaseUrl);
  try {
    await loadFixtures(second.db);
    await deleteExpiredTokens(second.db);
  } finally {
    await second.pool.end();
  }
}
