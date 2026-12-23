import { z } from 'zod';
import { readEnvFiles } from './env-files.js';

const pemSchema = z
  .string()
  .min(1)
  .transform((value) => value.split('\\n').join('\n'));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // Comma-separated list of allowed origins. Empty means no cross-origin access.
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  // Public base URL of the frontend. Confirmation links start with it; its origin is allowed by the Origin check.
  FRONTEND_URL: z.url(),
  SMTP_URL: z.string().min(1),
  MAIL_FROM: z.string().min(1),
  // Always true: production, the dev stack and the test stack keep the Secure refresh cookie (TC-AUTH-01, ADR-0009).
  COOKIE_SECURE: z.stringbool().default(true),
  // Every rate limit off. Only backend/.env.development and the test stack set it (ADR-0009); production never does.
  RATE_LIMITS_OFF: z.stringbool().default(false),
  // Test transactions for the UI scenario tests. Only the test stack sets it (ADR-0014); production never does.
  TEST_TRANSACTIONS: z.stringbool().default(false),
  // Number of reverse proxies in front of the app (Express `trust proxy`).
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Sign-up, resend and check-email limits per IP. Never raised as a dev or test workaround: RATE_LIMITS_OFF turns the limits off.
  SIGN_UP_RATE_LIMIT: z.coerce.number().int().positive().default(30),
  SIGN_UP_RESEND_RATE_LIMIT: z.coerce.number().int().positive().default(30),
  CHECK_EMAIL_RATE_LIMIT: z.coerce.number().int().positive().default(60),
  // PKCS#8 PEM. A literal backslash-n (as in a one-line env value) is read as a newline.
  JWT_PRIVATE_KEY: pemSchema,
  // SPKI PEM, same format.
  JWT_PUBLIC_KEY: pemSchema,
});

// The migrations need only the database: a deploy runs them without the secrets of the app.
const migrateEnvSchema = envSchema.pick({ NODE_ENV: true, LOG_LEVEL: true, DATABASE_URL: true });

export type Env = z.infer<typeof envSchema>;
export type MigrateEnv = z.infer<typeof migrateEnvSchema>;

function parseEnv<T extends z.ZodType>(schema: T, source: NodeJS.ProcessEnv): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** Parses the settings once at startup: the env files of backend/ with process.env on top. */
export function loadEnv(source: NodeJS.ProcessEnv = readEnvFiles()): Env {
  const env = parseEnv(envSchema, source);
  // Checked after the parse: a refinement on the schema would break `envSchema.pick` above.
  if (env.TEST_TRANSACTIONS) {
    const name = databaseName(env.DATABASE_URL);
    if (!name.endsWith('_test')) {
      throw new Error(
        `Invalid environment variables:\n✖ TEST_TRANSACTIONS is true, but the database "${name}" of DATABASE_URL does not end with _test: only a test database runs test transactions (ADR-0014).`,
      );
    }
  }
  return env;
}

function databaseName(databaseUrl: string): string {
  return decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
}

/** The settings of the migration command (src/db/migrate.ts), from the same sources. */
export function loadMigrateEnv(source: NodeJS.ProcessEnv = readEnvFiles()): MigrateEnv {
  return parseEnv(migrateEnvSchema, source);
}
