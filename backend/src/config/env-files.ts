import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

/**
 * The env files of backend/, weakest first: `.env`, `.env.local`, `.env.<NODE_ENV>`,
 * `.env.<NODE_ENV>.local`. Real environment variables win over every file.
 * In test, `.env.local` is skipped, so tests never depend on personal dev values.
 * Production has no env files: the image excludes them, and the platform sets real variables.
 */
export function envFileNames(nodeEnv: string): string[] {
  const local = nodeEnv === 'test' ? [] : ['.env.local'];
  return ['.env', ...local, `.env.${nodeEnv}`, `.env.${nodeEnv}.local`];
}

/** The merged values of the env files in `dir`, with `env` (process.env) on top. */
export function readEnvFiles(
  dir: string = process.cwd(),
  env: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const merged: NodeJS.ProcessEnv = {};
  for (const name of envFileNames(env.NODE_ENV ?? 'development')) {
    const file = path.join(dir, name);
    if (existsSync(file)) Object.assign(merged, parseEnv(readFileSync(file, 'utf8')));
  }
  return { ...merged, ...env };
}
