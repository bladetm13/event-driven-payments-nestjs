import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ACCESS_TOKENS } from '../../../core/tokens.js';
import { HttpError } from '../../../shared/errors.js';
import type { AccessClaims, AccessTokens } from '../utils/access-token.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by AccessTokenGuard. */
    auth?: AccessClaims;
  }
}

/**
 * Stateless: checks the Bearer access JWT and does not read the database.
 * 401 codes: `missing_token`, `invalid_token`, `expired_token`.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(@Inject(ACCESS_TOKENS) private readonly accessTokens: AccessTokens) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const header = req.headers.authorization;
    const match = header ? /^Bearer +(\S+)$/i.exec(header) : null;
    if (!match?.[1]) {
      throw new HttpError(401, 'missing_token', 'Bearer access token is required');
    }
    req.auth = await this.accessTokens.verify(match[1]);
    return true;
  }
}
