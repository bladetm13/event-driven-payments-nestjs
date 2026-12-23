import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type * as zod from 'zod';
import { Link } from 'react-router';
import { useSignUp } from '@/api/generated/auth/auth';
import { useCheckEmail } from '@/api/generated/users/users';
import type { ApiError } from '@/api/http';
import {
  MESSAGE_EMAIL_TAKEN,
  MESSAGE_ENTER_VALID_EMAIL,
  MESSAGE_SOMETHING_WENT_WRONG,
  MESSAGE_TOO_MANY_ATTEMPTS,
  signUpFormSchema,
} from '@/modules/auth/validation';
import { Button } from '@/shadcn/ui/button';
import { Card, CardContent, CardHeader } from '@/shadcn/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/shadcn/ui/field';
import { Input } from '@/shadcn/ui/input';
import { PageTitle } from '@/shared/components/PageTitle';
import { PATH_LOGIN } from '@/shared/paths';
import { CheckEmailCard } from './sign-up/CheckEmailCard';
import { EmailNotSentCard } from './sign-up/EmailNotSentCard';

const PASSWORD_HINT =
  'At least 8 characters with a digit, a lower-case letter, an upper-case letter and a special character.';
const PASSWORD_ERROR =
  'Password must have 8 to 255 characters with a digit, a lower-case letter, an upper-case letter and a special character.';

type SignUpInput = zod.input<typeof signUpFormSchema>;
type SignUpValues = zod.output<typeof signUpFormSchema>;

export default function SignUpPage() {
  // Errors stay until the next submit, so reValidateMode is onSubmit.
  const form = useForm<SignUpInput, unknown, SignUpValues>({
    resolver: zodResolver(signUpFormSchema),
    reValidateMode: 'onSubmit',
    defaultValues: { firstName: '', lastName: '', email: '', password: '' },
  });
  const { register, formState } = form;
  const fieldErrors = formState.errors;
  // The address the check-email call ran for, and the address the server refused with 409.
  const [checkedEmail, setCheckedEmail] = useState('');
  const [takenEmail, setTakenEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  // Set after 503 email_not_sent: the user exists, only the resend remains.
  const [notSentTo, setNotSentTo] = useState<string>();

  const trimmedEmail = useWatch({ control: form.control, name: 'email' }).trim();

  const emailCheck = useCheckEmail(
    { email: checkedEmail },
    { query: { enabled: checkedEmail !== '', retry: false } },
  );

  const signUp = useSignUp<ApiError>({
    mutation: {
      onSuccess: (_data, variables) => {
        setSentTo(variables.data.email);
      },
      onError: (error, variables) => {
        if (error.status === 409 || error.code === 'email_taken') {
          setTakenEmail(variables.data.email);
        }
        // Only the code: a proxy 503 has no Problem Details body and created no user.
        if (error.code === 'email_not_sent') {
          setNotSentTo(variables.data.email);
        }
      },
    },
  });

  const emailTaken =
    (emailCheck.data?.exists === true && checkedEmail === trimmedEmail) ||
    (takenEmail !== '' && takenEmail === trimmedEmail);

  const emailRegistration = register('email');

  const handleEmailBlur = () => {
    if (signUpFormSchema.shape.email.safeParse(trimmedEmail).success) {
      setCheckedEmail(trimmedEmail);
    }
  };

  const handleSubmit = form.handleSubmit((values) => {
    signUp.mutate({ data: values });
  });

  const errors = {
    firstName: fieldErrors.firstName ? 'Enter your first name.' : undefined,
    lastName: fieldErrors.lastName ? 'Enter your last name.' : undefined,
    email: fieldErrors.email ? MESSAGE_ENTER_VALID_EMAIL : undefined,
    password: fieldErrors.password ? PASSWORD_ERROR : undefined,
  };

  if (sentTo !== undefined) return <CheckEmailCard email={sentTo} />;
  if (notSentTo !== undefined) return <EmailNotSentCard email={notSentTo} />;

  const submitError = signUp.error
    ? signUp.error.status === 409 || signUp.error.code === 'email_taken'
      ? undefined
      : signUp.error.status === 429 || signUp.error.code === 'too_many_requests'
        ? MESSAGE_TOO_MANY_ATTEMPTS
        : MESSAGE_SOMETHING_WENT_WRONG
    : undefined;
  const emailMessage = errors.email ?? (emailTaken ? MESSAGE_EMAIL_TAKEN : undefined);

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <PageTitle page="Sign up" />
        <h1 className="font-heading text-xl font-semibold">Sign up</h1>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="sign-up-first-name">First name</FieldLabel>
              <Input
                id="sign-up-first-name"
                autoComplete="given-name"
                maxLength={100}
                {...register('firstName')}
                aria-invalid={errors.firstName ? true : undefined}
                aria-describedby={errors.firstName ? 'sign-up-first-name-error' : undefined}
              />
              {errors.firstName && (
                <FieldError id="sign-up-first-name-error">{errors.firstName}</FieldError>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="sign-up-last-name">Last name</FieldLabel>
              <Input
                id="sign-up-last-name"
                autoComplete="family-name"
                maxLength={100}
                {...register('lastName')}
                aria-invalid={errors.lastName ? true : undefined}
                aria-describedby={errors.lastName ? 'sign-up-last-name-error' : undefined}
              />
              {errors.lastName && (
                <FieldError id="sign-up-last-name-error">{errors.lastName}</FieldError>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="sign-up-email">Email</FieldLabel>
              <Input
                id="sign-up-email"
                type="email"
                autoComplete="email"
                {...emailRegistration}
                onBlur={(e) => {
                  void emailRegistration.onBlur(e);
                  handleEmailBlur();
                }}
                aria-invalid={emailMessage ? true : undefined}
                aria-describedby={emailMessage ? 'sign-up-email-error' : undefined}
              />
              {emailMessage && <FieldError id="sign-up-email-error">{emailMessage}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="sign-up-password">Password</FieldLabel>
              <Input
                id="sign-up-password"
                type="password"
                autoComplete="new-password"
                {...register('password')}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={
                  errors.password ? 'sign-up-password-error' : 'sign-up-password-hint'
                }
              />
              <FieldDescription id="sign-up-password-hint">{PASSWORD_HINT}</FieldDescription>
              {errors.password && (
                <FieldError id="sign-up-password-error">{errors.password}</FieldError>
              )}
            </Field>
          </FieldGroup>
          {submitError && <FieldError>{submitError}</FieldError>}
          <Button type="submit" disabled={signUp.isPending}>
            Sign up
          </Button>
        </form>
        <p className="text-muted-foreground mt-4 text-sm">
          Already have an account?{' '}
          <Link to={PATH_LOGIN} className="text-foreground underline underline-offset-4">
            Log in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
