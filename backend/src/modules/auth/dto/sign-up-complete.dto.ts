import { z } from 'zod';

export const emailTokenParams = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
