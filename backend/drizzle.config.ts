import { defineConfig } from 'drizzle-kit';
import { readEnvFiles } from './src/config/env-files.js';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: readEnvFiles().DATABASE_URL ?? '',
  },
});
