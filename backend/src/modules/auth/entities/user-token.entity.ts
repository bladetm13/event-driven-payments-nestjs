import { bigint, char, pgEnum, pgTable, timestamp, varchar } from 'drizzle-orm/pg-core';
import { users } from '../../users/user.entity.js';

export const USER_TOKEN_TYPES = ['sign_up', 'reset_password', 'change_email'] as const;

export const userTokenType = pgEnum('user_token_type', USER_TOKEN_TYPES);

export const userTokens = pgTable('user_token', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  userId: bigint('user_id', { mode: 'number' })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  type: userTokenType('type').notNull(),
  tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
  newEmail: varchar('new_email', { length: 180 }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserTokenRow = typeof userTokens.$inferSelect;
