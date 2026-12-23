import { Body, Controller, HttpCode, Inject, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../../../core/tokens.js';
import { ZodValidationPipe } from '../../../shared/nest/zod-validation.pipe.js';
import type { AuthSessionDto } from '../dto/auth-session.dto.js';
import { loginBody, type LoginBody } from '../dto/login.dto.js';
import { SessionService } from '../services/session.service.js';
import { setRefreshCookie } from '../utils/refresh-cookie.js';

@Controller('api/auth/login')
export class LoginController {
  constructor(
    @Inject(SessionService) private readonly service: SessionService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post()
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginBody)) body: LoginBody,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionDto> {
    const { accessToken, user, refreshToken, maxAge } = await this.service.login(body);
    setRefreshCookie(res, refreshToken, maxAge, this.config.cookieSecure);
    return { accessToken, user };
  }
}
