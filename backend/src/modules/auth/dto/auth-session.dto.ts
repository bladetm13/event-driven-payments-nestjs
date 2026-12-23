import type { UserDto } from '../../users/dto/user.dto.js';

export type AuthSessionDto = { accessToken: string; user: UserDto };
