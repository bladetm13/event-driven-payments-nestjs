import { z } from 'zod';

export const emailSchema = z
  .email()
  .max(180)
  .transform((value) => value.toLowerCase());

const hasDigit = /[0-9]/;
const hasLower = /[a-z]/;
const hasUpper = /[A-Z]/;
const hasSpecial = /[^A-Za-z0-9]/;

/** BC-AUTH-01: 8 to 255 characters with a digit, a lower-case, an upper-case and a special character. */
export const passwordSchema = z
  .string()
  .min(8)
  .max(255)
  .refine((value) => hasDigit.test(value), { error: 'Must contain a digit' })
  .refine((value) => hasLower.test(value), { error: 'Must contain a lower-case letter' })
  .refine((value) => hasUpper.test(value), { error: 'Must contain an upper-case letter' })
  .refine((value) => hasSpecial.test(value), { error: 'Must contain a special character' });

/**
 * The length limit applies to the raw value; the stored value is trimmed.
 * PostgreSQL text cannot hold U+0000 and the contract allows it, so each one becomes U+FFFD.
 * The replacement keeps a name that holds only U+0000 non-blank, as the contract requires.
 */
export const personNameSchema = z
  .string()
  .max(100)
  .refine((value) => value.trim().length > 0, { error: 'Must not be blank' })
  .transform((value) => value.replaceAll('\u0000', '�').trim());
