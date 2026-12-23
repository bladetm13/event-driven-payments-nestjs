import { useResendConfirmation } from '@/modules/auth/use-resend-confirmation';
import { Button } from '@/shadcn/ui/button';
import { Card, CardContent, CardHeader } from '@/shadcn/ui/card';
import { FieldError } from '@/shadcn/ui/field';
import { PageTitle } from '@/shared/components/PageTitle';

/** The "Check your email" state of the sign-up page, with the resend button. */
export function CheckEmailCard({ email }: { email: string }) {
  const resend = useResendConfirmation();

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <PageTitle page="Check your email" />
        <h1 className="font-heading text-xl font-semibold">Check your email</h1>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p>{`We sent a confirmation link to ${email}. Open it to finish signing up.`}</p>
        {/* The container stays mounted so screen readers announce the text change. */}
        <p role="status" className="empty:absolute">
          {resend.sentTo !== undefined && `We sent a new confirmation link to ${resend.sentTo}.`}
        </p>
        {resend.errorMessage && <FieldError>{resend.errorMessage}</FieldError>}
        <Button
          type="button"
          className="w-fit"
          disabled={resend.isPending}
          onClick={() => {
            resend.resend(email);
          }}
        >
          Resend confirmation email
        </Button>
      </CardContent>
    </Card>
  );
}
