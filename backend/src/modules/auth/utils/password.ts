import { hash, verify } from '@node-rs/argon2';

// argon2id is the library default algorithm. The cost values follow the OWASP minimum.
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    // A malformed stored hash must never open the door and must not reveal itself as a 500.
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Runs one verification against a throw-away hash, so a login for an unknown email takes
 * about as long as one for a known email.
 */
export async function verifyDummyPassword(password: string): Promise<void> {
  dummyHash ??= hashPassword('dummy-password-for-timing');
  await verifyPassword(await dummyHash, password);
}
