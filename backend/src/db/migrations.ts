import { existsSync } from 'node:fs';
import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from './client.js';

const migrationsFolder = path.resolve('drizzle');

/** Applies pending migrations. Returns false when no migrations exist yet. */
export async function runMigrations(databaseUrl: string): Promise<boolean> {
  // drizzle-kit writes the journal together with the first migration.
  if (!existsSync(path.join(migrationsFolder, 'meta', '_journal.json'))) {
    return false;
  }
  const { db, pool } = createDb(databaseUrl);
  try {
    await migrate(db, { migrationsFolder });
    return true;
  } finally {
    await pool.end();
  }
}
