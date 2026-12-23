import { Controller, Get, Inject, Query } from '@nestjs/common';
import type { z } from 'zod';
import { ZodValidationPipe } from '../../../shared/nest/zod-validation.pipe.js';
import { checkEmailQuery } from '../dto/check-email.dto.js';
import { UsersService } from '../users.service.js';

@Controller('api/users/check-email')
export class CheckEmailController {
  constructor(@Inject(UsersService) private readonly service: UsersService) {}

  @Get()
  checkEmail(
    @Query(new ZodValidationPipe(checkEmailQuery)) query: z.output<typeof checkEmailQuery>,
  ): Promise<{ exists: boolean }> {
    return this.service.checkEmail(query.email);
  }
}
