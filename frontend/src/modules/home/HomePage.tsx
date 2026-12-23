import { useGetCurrentUser } from '@/api/generated/users/users';
import { Button } from '@/shadcn/ui/button';
import { PageTitle } from '@/shared/components/PageTitle';

export default function HomePage() {
  // The http mutator already did the refresh and one retry, so a failure here is final.
  const user = useGetCurrentUser({ query: { retry: false } });

  if (user.isPending) {
    return (
      <>
        <PageTitle page="Home" />
        <div role="status" className="text-muted-foreground">
          Loading…
        </div>
      </>
    );
  }

  if (user.isError) {
    return (
      <>
        <PageTitle page="Home" />
        <div className="flex flex-col items-start gap-4">
          <p role="alert">Could not load your profile.</p>
          <Button onClick={() => void user.refetch()}>Retry</Button>
        </div>
      </>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <PageTitle page="Home" />
      <h1 className="font-heading text-2xl font-semibold">{`Welcome, ${user.data.firstName}`}</h1>
      <p>{`You are signed in as ${user.data.email}.`}</p>
    </section>
  );
}
