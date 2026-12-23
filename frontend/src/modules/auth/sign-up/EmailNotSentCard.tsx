import { useResendConfirmation } from '@/modules/auth/use-resend-confirmation';
import { MESSAGE_TRY_AGAIN_LATER } from '@/modules/auth/validation';
import { Button } from '@/shadcn/ui/button';
import { Card, CardContent, CardHeader } from '@/shadcn/ui/card';
import { FieldError } from '@/shadcn/ui/field';
import { PageTitle } from '@/shared/components/PageTitle';
import { CheckEmailCard } from './CheckEmailCard';

/** The sign-up page after 503 email_not_sent: the user exists, so only the resend is offered. */
export function EmailNotSentCard({ email }: { email: string }) {
  const resend = useResendConfirmation();

  if (resend.sentTo !== undefined) return <CheckEmailCard email={resend.sentTo} />;

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <PageTitle page="Sign up" />
        <h1 className="font-heading text-xl font-semibold">Sign up</h1>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FieldError>{resend.errorMessage ?? MESSAGE_TRY_AGAIN_LATER}</FieldError>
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
