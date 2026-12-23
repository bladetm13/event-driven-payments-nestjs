import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import type * as zod from 'zod';
import { useLogin } from '@/api/generated/auth/auth';
import type { ApiError } from '@/api/http';
import { setSession } from '@/shared/stores/session-store';
import {
  loginFormSchema,
  MESSAGE_ENTER_VALID_EMAIL,
  MESSAGE_SOMETHING_WENT_WRONG,
  MESSAGE_TOO_MANY_ATTEMPTS,
} from '@/modules/auth/validation';
import { Button } from '@/shadcn/ui/button';
import { Card, CardContent, CardHeader } from '@/shadcn/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shadcn/ui/field';
import { Input } from '@/shadcn/ui/input';
import { PageTitle } from '@/shared/components/PageTitle';
import { PATH_HOME, PATH_SIGN_UP } from '@/shared/paths';

function loginErrorMessage(error: ApiError): string {
  if (error.status === 429 || error.code === 'too_many_requests') return MESSAGE_TOO_MANY_ATTEMPTS;
  switch (error.code) {
    case 'invalid_credentials':
      return 'Invalid email or password.';
    case 'user_email_unverified':
      return 'Please confirm your email. We sent you a new confirmation link.';
    case 'user_blocked':
      return 'Your account is blocked.';
    default:
      return MESSAGE_SOMETHING_WENT_WRONG;
  }
}

type LoginInput = zod.input<typeof loginFormSchema>;
type LoginValues = zod.output<typeof loginFormSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  // Errors stay until the next submit, so reValidateMode is onSubmit.
  const { register, handleSubmit, formState } = useForm<LoginInput, unknown, LoginValues>({
    resolver: zodResolver(loginFormSchema),
    reValidateMode: 'onSubmit',
    defaultValues: { email: '', password: '', rememberMe: false },
  });
  const emailError = formState.errors.email ? MESSAGE_ENTER_VALID_EMAIL : undefined;
  const passwordError = formState.errors.password ? 'Enter your password.' : undefined;

  const login = useLogin<ApiError>({
    mutation: {
      onSuccess: (session) => {
        setSession({ accessToken: session.accessToken, user: session.user });
        void navigate(PATH_HOME);
      },
    },
  });

  const onSubmit = handleSubmit((values) => {
    login.mutate({ data: values });
  });

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <PageTitle page="Log in" />
        <h1 className="font-heading text-xl font-semibold">Log in</h1>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            void onSubmit(event);
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="login-email">Email</FieldLabel>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                {...register('email')}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? 'login-email-error' : undefined}
              />
              {emailError && <FieldError id="login-email-error">{emailError}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="login-password">Password</FieldLabel>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                {...register('password')}
                aria-invalid={passwordError ? true : undefined}
                aria-describedby={passwordError ? 'login-password-error' : undefined}
              />
              {passwordError && <FieldError id="login-password-error">{passwordError}</FieldError>}
            </Field>
            <div className="flex items-center gap-2">
              <input
                id="login-remember-me"
                type="checkbox"
                className="accent-primary size-4"
                {...register('rememberMe')}
              />
              <FieldLabel htmlFor="login-remember-me">Remember me</FieldLabel>
            </div>
          </FieldGroup>
          {login.error && <FieldError>{loginErrorMessage(login.error)}</FieldError>}
          <Button type="submit" disabled={login.isPending}>
            Log in
          </Button>
        </form>
        <p className="text-muted-foreground mt-4 text-sm">
          No account yet?{' '}
          <Link to={PATH_SIGN_UP} className="text-foreground underline underline-offset-4">
            Sign up
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
