import { Inject, Injectable } from '@nestjs/common';
import { HttpError } from '../../shared/errors.js';
import { toUserDto, type UserDto } from './dto/user.dto.js';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class UsersService {
  constructor(@Inject(UsersRepository) private readonly repo: UsersRepository) {}

  /** `email` is already lower-cased by the request schema. */
  async checkEmail(email: string): Promise<{ exists: boolean }> {
    return { exists: await this.repo.emailExists(email) };
  }

  /** The access JWT is stateless, so a token of a deleted user is refused here. */
  async getMe(userId: number): Promise<UserDto> {
    const user = await this.repo.findById(userId);
    if (!user) throw new HttpError(401, 'invalid_token', 'Access token is invalid');
    return toUserDto(user);
  }
}
