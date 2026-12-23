import { z } from 'zod';
import { emailSchema } from '../user-fields.js';

export const checkEmailQuery = z.object({ email: emailSchema });
