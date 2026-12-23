// Checks the runtime config of the web app against the committed env.json.sample.
// The dev server runs it first, so the app never starts with a missing or wrongly typed key.
// A deploy runs it on the env.json it generated, before it mounts the file into the container.
//   node scripts/check-env.mjs                  checks public/env.json
//   node scripts/check-env.mjs <path/env.json>  checks another file
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Compares the keys and value types of a config with its sample.
 * An empty value is allowed: an empty API_URL means the same origin.
 * @param {Record<string, unknown>} sample
 * @param {Record<string, unknown>} actual
 */
export function compareEnv(sample, actual) {
  const missing = Object.keys(sample).filter((key) => !(key in actual));
  const wrongType = Object.keys(sample)
    .filter((key) => key in actual && typeof actual[key] !== typeof sample[key])
    .map((key) => `${key} (${typeof sample[key]} expected, ${typeof actual[key]} found)`);
  const extra = Object.keys(actual).filter((key) => !(key in sample));
  return { missing, wrongType, extra };
}

/** @param {string} path */
function readJson(path) {
  /** @type {unknown} */
  const value = JSON.parse(readFileSync(path, 'utf8'));
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${path} must hold one JSON object`);
  }
  return /** @type {Record<string, unknown>} */ (value);
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const samplePath = `${root}env.json.sample`;
  const envPath = process.argv[2] ?? `${root}public/env.json`;
  const hint = `Compare ${envPath} with env.json.sample (make frontend/public/env.json creates it).`;

  let actual;
  try {
    actual = readJson(envPath);
  } catch (error) {
    console.error(`check-env: cannot read ${envPath}: ${String(error)}\n${hint}`);
    return 1;
  }
  const { missing, wrongType, extra } = compareEnv(readJson(samplePath), actual);
  if (extra.length > 0) {
    console.warn(`check-env: keys not in env.json.sample, ignored: ${extra.join(', ')}`);
  }
  if (missing.length > 0 || wrongType.length > 0) {
    if (missing.length > 0)
      console.error(`check-env: missing keys in ${envPath}: ${missing.join(', ')}`);
    if (wrongType.length > 0)
      console.error(`check-env: wrong value types: ${wrongType.join(', ')}`);
    console.error(hint);
    return 1;
  }
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
