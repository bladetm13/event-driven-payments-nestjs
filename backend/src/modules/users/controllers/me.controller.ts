import { Controller, Get, Inject, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard.js';
import type { UserDto } from '../dto/user.dto.js';
import { UsersService } from '../users.service.js';

@Controller('api/users/me')
export class MeController {
  constructor(@Inject(UsersService) private readonly service: UsersService) {}

  @Get()
  @UseGuards(AccessTokenGuard)
  getMe(@Req() req: Request): Promise<UserDto> {
    // AccessTokenGuard always sets req.auth before this handler runs.
    const userId = req.auth?.userId;
    if (userId === undefined) throw new Error('AccessTokenGuard did not set req.auth');
    return this.service.getMe(userId);
  }
}
