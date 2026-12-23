import { z } from 'zod';
import { emailSchema, passwordSchema, personNameSchema } from '../../users/user-fields.js';

export const signUpBody = z.strictObject({
  firstName: personNameSchema,
  lastName: personNameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type SignUpBody = z.infer<typeof signUpBody>;
