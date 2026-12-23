import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ACCESS_TOKENS } from '../../../core/tokens.js';
import { HttpError } from '../../../shared/errors.js';
import { AuthRepository } from '../auth.repository.js';
import type { AccessClaims, AccessTokens } from '../utils/access-token.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * BC-AUTH-03: a state-changing request under /api with the valid access JWT of a blocked user
 * gives 403, public routes included. The flag is read on every such request, with no cache.
 * A missing, invalid or expired token passes: the route decides (a protected route answers 401).
 */
@Injectable()
export class BlockedAccountGuard implements CanActivate {
  constructor(
    @Inject(AuthRepository) private readonly repo: AuthRepository,
    @Inject(ACCESS_TOKENS) private readonly accessTokens: AccessTokens,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) return true;
    // Express matches routes case-insensitively, so the prefix check must too.
    if (!req.path.toLowerCase().startsWith('/api/')) return true;
    const match = req.headers.authorization
      ? /^Bearer +(\S+)$/i.exec(req.headers.authorization)
      : null;
    if (!match?.[1]) return true;

    let claims: AccessClaims;
    try {
      claims = await this.accessTokens.verify(match[1]);
    } catch (err) {
      if (err instanceof HttpError) return true;
      throw err;
    }
    if (await this.repo.findBlockedFlag(claims.userId))
      throw new HttpError(403, 'account_blocked', 'Your account is blocked');
    return true;
  }
}
