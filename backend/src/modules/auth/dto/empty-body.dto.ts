import { z } from 'zod';

/** Refresh and logout take no input. A missing body is parsed as `{}`. */
export const emptyBody = z.preprocess((value) => value ?? {}, z.strictObject({}));
