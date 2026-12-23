import * as zod from 'zod';
import {
  LoginBody,
  ResendConfirmationEmailBody,
  SignUpBody,
} from '@/api/generated/zod/auth/auth.zod';

// Field constraints come only from the generated schemas. The form trims text before it checks it,
// as the API stores it trimmed: this is the only rule added on top of the contract.
const trimmed = <T extends zod.ZodType<unknown, string>>(
  schema: T,
): zod.ZodPipe<zod.ZodString, T> =>
  zod.string().trim().pipe(schema);

export const signUpFormSchema = SignUpBody.extend({
  firstName: trimmed(SignUpBody.shape.firstName),
  lastName: trimmed(SignUpBody.shape.lastName),
  email: trimmed(SignUpBody.shape.email),
});

export const loginFormSchema = LoginBody.extend({ email: trimmed(LoginBody.shape.email) });

export const resendFormSchema = ResendConfirmationEmailBody.extend({
  email: trimmed(ResendConfirmationEmailBody.shape.email),
});

export const MESSAGE_TOO_MANY_ATTEMPTS = 'Too many attempts. Try again later.';
export const MESSAGE_SOMETHING_WENT_WRONG = 'Something went wrong. Try again.';
export const MESSAGE_EMAIL_TAKEN = 'This email is already registered.';
export const MESSAGE_TRY_AGAIN_LATER = 'Something went wrong. Try again later.';
export const MESSAGE_ENTER_VALID_EMAIL = 'Enter a valid email.';
