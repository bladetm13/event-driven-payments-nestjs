#!/usr/bin/env node
// Waits until PostgreSQL at DATABASE_URL accepts connections. Used by CI.
//   node scripts/wait-for-db.mjs [timeout-seconds]
import pg from 'pg';

const timeoutMs = Number(process.argv[2] ?? 60) * 1000;
const url = process.env.DATABASE_URL;
if (!url) {
  process.stderr.write('DATABASE_URL is not set\n');
  process.exit(1);
}

const deadline = Date.now() + timeoutMs;
for (;;) {
  try {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    await client.end();
    process.stdout.write('Database is ready\n');
    process.exit(0);
  } catch (err) {
    if (Date.now() > deadline) {
      process.stderr.write(`Database is not ready after ${timeoutMs / 1000}s: ${String(err)}\n`);
      process.exit(1);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
