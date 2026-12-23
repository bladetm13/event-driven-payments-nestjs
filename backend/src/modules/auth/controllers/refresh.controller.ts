import { Body, Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../../../core/tokens.js';
import { HttpError } from '../../../shared/errors.js';
import { ZodValidationPipe } from '../../../shared/nest/zod-validation.pipe.js';
import type { AuthSessionDto } from '../dto/auth-session.dto.js';
import { emptyBody } from '../dto/empty-body.dto.js';
import { SessionService } from '../services/session.service.js';
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from '../utils/refresh-cookie.js';

@Controller('api/auth/refresh')
export class RefreshController {
  constructor(
    @Inject(SessionService) private readonly service: SessionService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post()
  @HttpCode(200)
  async refresh(
    @Body(new ZodValidationPipe(emptyBody)) _body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionDto> {
    try {
      const { accessToken, user, refreshToken, maxAge } = await this.service.refresh(
        readRefreshCookie(req),
      );
      setRefreshCookie(res, refreshToken, maxAge, this.config.cookieSecure);
      return { accessToken, user };
    } catch (err) {
      // Every 401 ends the cookie, so the browser stops sending a dead token.
      if (err instanceof HttpError && err.status === 401) {
        clearRefreshCookie(res, this.config.cookieSecure);
      }
      throw err;
    }
  }
}
