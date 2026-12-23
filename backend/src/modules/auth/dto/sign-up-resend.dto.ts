import { z } from 'zod';
import { emailSchema } from '../../users/user-fields.js';

export const resendBody = z.strictObject({ email: emailSchema });
export type ResendBody = z.infer<typeof resendBody>;
