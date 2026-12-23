import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { useResendConfirmation } from '@/modules/auth/use-resend-confirmation';
import { MESSAGE_ENTER_VALID_EMAIL, resendFormSchema } from '@/modules/auth/validation';
import { Button, buttonVariants } from '@/shadcn/ui/button';
import { Field, FieldError, FieldLabel } from '@/shadcn/ui/field';
import { Input } from '@/shadcn/ui/input';
import { PageTitle } from '@/shared/components/PageTitle';
import { PATH_LOGIN } from '@/shared/paths';

/** The confirmation page for a link the API refused (400 or 404): asks for the email to resend to. */
export function InvalidLinkState() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const resend = useResendConfirmation();

  const handleSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    const parsed = resendFormSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(MESSAGE_ENTER_VALID_EMAIL);
      return;
    }
    setEmailError(undefined);
    resend.resend(parsed.data.email);
  };

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4">
      <PageTitle page="Link is invalid or expired" />
      <h1 className="font-heading text-xl font-semibold">Link is invalid or expired</h1>
      <p role="alert">This confirmation link is invalid, expired or already used.</p>
      <p>Enter your email and we will send you a new link.</p>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor="resend-email">Email</FieldLabel>
          <Input
            id="resend-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? 'resend-email-error' : undefined}
          />
          {emailError && <FieldError id="resend-email-error">{emailError}</FieldError>}
        </Field>
        {/* The container stays mounted so screen readers announce the text change. */}
        <p role="status" className="empty:absolute">
          {resend.sentTo !== undefined &&
            `If ${resend.sentTo} is waiting for confirmation, we sent a new link to it.`}
        </p>
        {resend.errorMessage && <FieldError>{resend.errorMessage}</FieldError>}
        <Button type="submit" className="w-fit" disabled={resend.isPending}>
          Resend confirmation email
        </Button>
      </form>
      <Link to={PATH_LOGIN} className={buttonVariants({ variant: 'outline', className: 'w-fit' })}>
        Log in
      </Link>
    </section>
  );
}
