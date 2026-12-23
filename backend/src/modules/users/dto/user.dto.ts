import type { Role, UserRow } from '../user.entity.js';

export type UserDto = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  roles: Role[];
};

/** Maps a row to the contract `User`. Never add password_hash or flags here. */
export function toUserDto(row: UserRow): UserDto {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    roles: row.roles,
  };
}
