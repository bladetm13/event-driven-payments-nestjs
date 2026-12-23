import {
  Inject,
  Module,
  RequestMethod,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import {
  APP_CONFIG,
  RATE_LIMIT,
  type AppConfig,
  type RateLimitFactory,
} from '../../core/tokens.js';
import { CheckEmailController } from './controllers/check-email.controller.js';
import { MeController } from './controllers/me.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

@Module({
  controllers: [CheckEmailController, MeController],
  providers: [UsersRepository, UsersService],
})
export class UsersModule implements NestModule {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(RATE_LIMIT) private readonly rateLimit: RateLimitFactory,
  ) {}

  configure(consumer: MiddlewareConsumer): void {
    // Built here, not at module scope, so every createApp call gets its own counters.
    const checkEmailLimit = this.rateLimit({
      windowMs: 60_000,
      limit: this.config.checkEmailRateLimit,
    });
    consumer
      .apply(checkEmailLimit)
      .forRoutes({ path: 'api/users/check-email', method: RequestMethod.GET });
  }
}
