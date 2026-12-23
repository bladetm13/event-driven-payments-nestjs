import { Global, Module, type DynamicModule } from '@nestjs/common';
import type { AppDeps } from '../app.js';
import { createAccessTokens } from '../modules/auth/utils/access-token.js';
import { rateLimitFactory } from '../shared/middleware/rate-limit.js';
import {
  ACCESS_TOKENS,
  APP_CONFIG,
  DB,
  LOGGER,
  MAILER,
  RATE_LIMIT,
  type AppConfig,
} from './tokens.js';

@Global()
@Module({})
export class CoreModule {
  /** `origins` is computed once by createApp, and feeds the Origin check. */
  static forRoot(deps: AppDeps, origins: string[]): DynamicModule {
    const config: AppConfig = {
      origins,
      frontendUrl: deps.frontendUrl,
      cookieSecure: deps.cookieSecure,
      signUpRateLimit: deps.signUpRateLimit ?? 30,
      signUpResendRateLimit: deps.signUpResendRateLimit ?? 30,
      checkEmailRateLimit: deps.checkEmailRateLimit ?? 60,
    };
    const providers = [
      { provide: DB, useValue: deps.db },
      { provide: LOGGER, useValue: deps.logger },
      { provide: MAILER, useValue: deps.mailer },
      {
        provide: ACCESS_TOKENS,
        useValue: createAccessTokens({
          privateKeyPem: deps.jwtPrivateKey,
          publicKeyPem: deps.jwtPublicKey,
        }),
      },
      { provide: APP_CONFIG, useValue: config },
      { provide: RATE_LIMIT, useValue: rateLimitFactory(deps.rateLimitsOff ?? false) },
    ];
    return {
      module: CoreModule,
      global: true,
      providers,
      exports: providers.map((provider) => provider.provide),
    };
  }
}
