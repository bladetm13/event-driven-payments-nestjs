import { Module, type DynamicModule } from '@nestjs/common';
import type { AppDeps } from './app.js';
import { CoreModule } from './core/core.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({})
export class AppModule {
  static forRoot(deps: AppDeps, origins: string[]): DynamicModule {
    return {
      module: AppModule,
      imports: [CoreModule.forRoot(deps, origins), HealthModule, UsersModule, AuthModule],
    };
  }
}
