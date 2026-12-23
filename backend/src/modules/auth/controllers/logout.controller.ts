import { Body, Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../../../core/tokens.js';
import { ZodValidationPipe } from '../../../shared/nest/zod-validation.pipe.js';
import { emptyBody } from '../dto/empty-body.dto.js';
import { SessionService } from '../services/session.service.js';
import { clearRefreshCookie, readRefreshCookie } from '../utils/refresh-cookie.js';

@Controller('api/auth/logout')
export class LogoutController {
  constructor(
    @Inject(SessionService) private readonly service: SessionService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post()
  @HttpCode(204)
  async logout(
    @Body(new ZodValidationPipe(emptyBody)) _body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.service.logout(readRefreshCookie(req));
    clearRefreshCookie(res, this.config.cookieSecure);
  }
}
