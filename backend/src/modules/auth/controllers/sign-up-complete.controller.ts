import { Controller, HttpCode, Inject, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { z } from 'zod';
import { APP_CONFIG, type AppConfig } from '../../../core/tokens.js';
import { ZodValidationPipe } from '../../../shared/nest/zod-validation.pipe.js';
import type { AuthSessionDto } from '../dto/auth-session.dto.js';
import { emailTokenParams } from '../dto/sign-up-complete.dto.js';
import { SignUpService } from '../services/sign-up.service.js';
import { setRefreshCookie } from '../utils/refresh-cookie.js';

@Controller('api/auth/sign-up/complete/:token')
export class SignUpCompleteController {
  constructor(
    @Inject(SignUpService) private readonly service: SignUpService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post()
  @HttpCode(200)
  async completeSignUp(
    @Param(new ZodValidationPipe(emailTokenParams)) params: z.output<typeof emailTokenParams>,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionDto> {
    const { accessToken, user, refreshToken, maxAge } = await this.service.completeSignUp(
      params.token,
    );
    setRefreshCookie(res, refreshToken, maxAge, this.config.cookieSecure);
    return { accessToken, user };
  }
}
