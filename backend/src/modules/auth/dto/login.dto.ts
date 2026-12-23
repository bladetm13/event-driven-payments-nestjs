import { z } from 'zod';
import { emailSchema } from '../../users/user-fields.js';

export const loginBody = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(255),
  rememberMe: z.boolean().default(false),
});
export type LoginBody = z.infer<typeof loginBody>;
