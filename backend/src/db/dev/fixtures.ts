import { sql } from 'drizzle-orm';
import { hashPassword } from '../../modules/auth/utils/password.js';
import { users, type NewUserRow } from '../../modules/users/user.entity.js';
import type { Db } from '../client.js';

// Meets BC-AUTH-01. The .test top-level domain is reserved (RFC 2606): no mail leaves the machine.
const DEMO_PASSWORD = 'Demo-password-1';

type DemoUser = Omit<NewUserRow, 'passwordHash'>;

export const DEMO_USERS = [
  {
    email: 'active@demo.test',
    firstName: 'Demo',
    lastName: 'Active',
    roles: ['user'],
    emailVerified: true,
    blocked: false,
  },
  {
    email: 'blocked@demo.test',
    firstName: 'Demo',
    lastName: 'Blocked',
    roles: ['user'],
    emailVerified: true,
    blocked: true,
  },
  {
    email: 'unconfirmed@demo.test',
    firstName: 'Demo',
    lastName: 'Unconfirmed',
    roles: ['user'],
    emailVerified: false,
    blocked: false,
  },
  {
    email: 'admin@demo.test',
    firstName: 'Demo',
    lastName: 'Admin',
    roles: ['user', 'admin'],
    emailVerified: true,
    blocked: false,
  },
] as const satisfies readonly DemoUser[];

/**
 * Upserts the demo users by email and sets every fixture column, so a second run restores them.
 * The id, the creation time, the tokens of a demo user and every other row stay.
 * One hash serves all rows: they share the password.
 */
export async function loadFixtures(db: Db): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  await db
    .insert(users)
    .values(DEMO_USERS.map((user) => ({ ...user, roles: [...user.roles], passwordHash })))
    .onConflictDoUpdate({
      target: users.email,
      set: {
        passwordHash: sql`excluded.password_hash`,
        firstName: sql`excluded.first_name`,
        lastName: sql`excluded.last_name`,
        roles: sql`excluded.roles`,
        emailVerified: sql`excluded.email_verified`,
        blocked: sql`excluded.blocked`,
      },
    });
}
