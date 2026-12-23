const UNIQUE_VIOLATION = '23505';

/**
 * True when a query failed on a unique index (PostgreSQL error code 23505).
 * Drizzle wraps driver errors in DrizzleQueryError, so the check also reads `cause`.
 */
export function isDuplicateKeyError(err: unknown): boolean {
  for (let current: unknown = err; current instanceof Error; current = current.cause) {
    if ('code' in current && current.code === UNIQUE_VIOLATION) return true;
  }
  return false;
}
