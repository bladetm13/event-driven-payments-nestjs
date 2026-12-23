import {
  Inject,
  Module,
  RequestMethod,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { Request } from 'express';
import {
  APP_CONFIG,
  RATE_LIMIT,
  type AppConfig,
  type RateLimitFactory,
} from '../../core/tokens.js';
import { requireAllowedOrigin, requireJsonContentType } from '../../shared/middleware/csrf.js';
import { AuthRepository } from './auth.repository.js';
import { LoginController } from './controllers/login.controller.js';
import { LogoutController } from './controllers/logout.controller.js';
import { RefreshController } from './controllers/refresh.controller.js';
import { SignUpCompleteController } from './controllers/sign-up-complete.controller.js';
import { SignUpResendController } from './controllers/sign-up-resend.controller.js';
import { SignUpController } from './controllers/sign-up.controller.js';
import { BlockedAccountGuard } from './guards/blocked-account.guard.js';
import { SessionService } from './services/session.service.js';
import { SignUpService } from './services/sign-up.service.js';

// Login limits count failed attempts only. They run before validation, so a bad body counts too.
function loginKey(req: Request): string {
  const email: unknown = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? email.toLowerCase().slice(0, 255) : '';
}

@Module({
  controllers: [
    SignUpController,
    SignUpResendController,
    SignUpCompleteController,
    LoginController,
    RefreshController,
    LogoutController,
  ],
  providers: [
    AuthRepository,
    SignUpService,
    SessionService,
    // Global: every later state-changing route gets BC-AUTH-03 without code.
    { provide: APP_GUARD, useClass: BlockedAccountGuard },
  ],
})
export class AuthModule implements NestModule {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(RATE_LIMIT) private readonly rateLimit: RateLimitFactory,
  ) {}

  configure(consumer: MiddlewareConsumer): void {
    // Built here, not at module scope, so every createApp call gets its own counters.
    const signUpLimit = this.rateLimit({
      windowMs: 15 * 60_000,
      limit: this.config.signUpRateLimit,
    });
    // Own counter: a guest who has just signed up from this IP must still be able to resend.
    const resendLimit = this.rateLimit({
      windowMs: 15 * 60_000,
      limit: this.config.signUpResendRateLimit,
    });
    const loginByEmailLimit = this.rateLimit({
      windowMs: 5 * 60_000,
      limit: 5,
      keyPart: loginKey,
      failedOnly: true,
    });
    const loginByIpLimit = this.rateLimit({ windowMs: 15 * 60_000, limit: 50, failedOnly: true });

    consumer.apply(signUpLimit).forRoutes({ path: 'api/auth/sign-up', method: RequestMethod.POST });
    consumer
      .apply(resendLimit)
      .forRoutes({ path: 'api/auth/sign-up/resend', method: RequestMethod.POST });
    consumer
      .apply(loginByEmailLimit, loginByIpLimit)
      .forRoutes({ path: 'api/auth/login', method: RequestMethod.POST });
    // Refresh and logout run on a cookie, so they refuse cross-site calls (CSRF).
    consumer
      .apply(requireAllowedOrigin(this.config.origins), requireJsonContentType)
      .forRoutes(
        { path: 'api/auth/refresh', method: RequestMethod.POST },
        { path: 'api/auth/logout', method: RequestMethod.POST },
      );
  }
}
