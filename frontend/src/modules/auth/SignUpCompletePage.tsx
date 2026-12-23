import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useCompleteSignUp } from '@/api/generated/auth/auth';
import type { ApiError } from '@/api/http';
import { setSession } from '@/shared/stores/session-store';
import { Button } from '@/shadcn/ui/button';
import { PageTitle } from '@/shared/components/PageTitle';
import { PATH_HOME } from '@/shared/paths';
import { InvalidLinkState } from './sign-up/InvalidLinkState';

export default function SignUpCompletePage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const requested = useRef(false);

  const complete = useCompleteSignUp<ApiError>({
    mutation: {
      onSuccess: (session) => {
        setSession({ accessToken: session.accessToken, user: session.user });
        void navigate(PATH_HOME, { replace: true });
      },
    },
  });
  const { mutate } = complete;

  useEffect(() => {
    // The token is single use, so the StrictMode double effect must not call twice.
    if (requested.current) return;
    requested.current = true;
    mutate({ token });
  }, [mutate, token]);

  // 403 account_blocked ends the session and opens the login page (SessionEndHandler), so the
  // loading text stays until then instead of flashing an error.
  const blocked = complete.isError && complete.error.code === 'account_blocked';

  if (complete.isError && !blocked) {
    const status = complete.error.status;
    if (status === 400 || status === 404) return <InvalidLinkState />;
    return (
      <section className="mx-auto flex max-w-md flex-col gap-4">
        <PageTitle page="Something went wrong" />
        <h1 className="font-heading text-xl font-semibold">Something went wrong</h1>
        <Button
          className="w-fit"
          onClick={() => {
            mutate({ token });
          }}
        >
          Try again
        </Button>
      </section>
    );
  }

  return (
    <div role="status" className="text-muted-foreground">
      <PageTitle page="Confirming your email" />
      Confirming your email…
    </div>
  );
}
