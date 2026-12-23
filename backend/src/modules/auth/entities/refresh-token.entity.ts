import { bigint, boolean, char, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../../users/user.entity.js';

export const refreshTokens = pgTable(
  'refresh_token',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    userId: bigint('user_id', { mode: 'number' })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedBy: bigint('replaced_by', { mode: 'number' }),
    rememberMe: boolean('remember_me').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('refresh_token_family_id_idx').on(table.familyId)],
);

export type RefreshTokenRow = typeof refreshTokens.$inferSelect;
