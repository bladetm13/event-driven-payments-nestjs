import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../../../shared/nest/zod-validation.pipe.js';
import { resendBody, type ResendBody } from '../dto/sign-up-resend.dto.js';
import { SignUpService } from '../services/sign-up.service.js';

@Controller('api/auth/sign-up/resend')
export class SignUpResendController {
  constructor(@Inject(SignUpService) private readonly service: SignUpService) {}

  @Post()
  @HttpCode(204)
  async resendConfirmation(
    @Body(new ZodValidationPipe(resendBody)) body: ResendBody,
  ): Promise<void> {
    await this.service.resendConfirmation(body.email);
  }
}
