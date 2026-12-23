import { createHash, randomBytes } from 'node:crypto';

/** 32 random bytes as base64url without padding: 43 characters. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Lower-case hex SHA-256 (64 characters). Only this hash is stored, never the token. */
export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
