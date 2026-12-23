import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../../../shared/nest/zod-validation.pipe.js';
import { signUpBody, type SignUpBody } from '../dto/sign-up.dto.js';
import { SignUpService } from '../services/sign-up.service.js';

@Controller('api/auth/sign-up')
export class SignUpController {
  constructor(@Inject(SignUpService) private readonly service: SignUpService) {}

  @Post()
  @HttpCode(204)
  async signUp(@Body(new ZodValidationPipe(signUpBody)) body: SignUpBody): Promise<void> {
    await this.service.signUp(body);
  }
}
