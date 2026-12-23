import { randomUUID } from 'node:crypto';
import {
  calculateJwkThumbprint,
  errors,
  exportJWK,
  importPKCS8,
  importSPKI,
  jwtVerify,
  SignJWT,
  type CryptoKey,
} from 'jose';
import { HttpError } from '../../../shared/errors.js';
import { ROLES, type Role } from '../../users/user.entity.js';

const ACCESS_TOKEN_TTL_SECONDS = 900;
const ALG = 'EdDSA';

export type AccessClaims = { userId: number; roles: Role[] };

export type AccessTokens = {
  sign(claims: AccessClaims): Promise<string>;
  /** Throws HttpError 401 `expired_token` or `invalid_token`. */
  verify(token: string): Promise<AccessClaims>;
};

type Keys = { privateKey: CryptoKey; publicKey: CryptoKey; kid: string };

function isRole(value: unknown): value is Role {
  return ROLES.some((role) => role === value);
}

/** Keys are imported on first use, so building the app stays synchronous. */
export function createAccessTokens(config: {
  privateKeyPem: string;
  publicKeyPem: string;
}): AccessTokens {
  let keys: Promise<Keys> | undefined;
  const load = (): Promise<Keys> =>
    (keys ??= (async () => {
      const privateKey = await importPKCS8(config.privateKeyPem, ALG);
      const publicKey = await importSPKI(config.publicKeyPem, ALG);
      const kid = await calculateJwkThumbprint(await exportJWK(publicKey));
      return { privateKey, publicKey, kid };
    })());

  return {
    async sign({ userId, roles }) {
      const { privateKey, kid } = await load();
      const iat = Math.floor(Date.now() / 1000);
      return new SignJWT({ roles })
        .setProtectedHeader({ alg: ALG, typ: 'JWT', kid })
        .setSubject(String(userId))
        .setIssuedAt(iat)
        .setExpirationTime(iat + ACCESS_TOKEN_TTL_SECONDS)
        .setJti(randomUUID())
        .sign(privateKey);
    },

    async verify(token) {
      const { publicKey } = await load();
      try {
        // The last base64url character of an Ed25519 signature has spare bits that a lenient
        // decoder ignores. Refuse a non-canonical encoding, so one token has one valid form.
        const signature = token.split('.')[2] ?? '';
        if (Buffer.from(signature, 'base64url').toString('base64url') !== signature) {
          throw new HttpError(401, 'invalid_token', 'Access token is invalid');
        }
        const { payload } = await jwtVerify(token, publicKey, { algorithms: [ALG] });
        const userId = Number(payload.sub);
        const roles: unknown = payload.roles;
        if (!Number.isSafeInteger(userId) || !Array.isArray(roles) || !roles.every(isRole)) {
          throw new HttpError(401, 'invalid_token', 'Access token is invalid');
        }
        return { userId, roles };
      } catch (err) {
        if (err instanceof HttpError) throw err;
        if (err instanceof errors.JWTExpired) {
          throw new HttpError(401, 'expired_token', 'Access token has expired');
        }
        throw new HttpError(401, 'invalid_token', 'Access token is invalid');
      }
    },
  };
}
