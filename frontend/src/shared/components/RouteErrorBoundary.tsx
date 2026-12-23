import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

import { buttonVariants } from '@/shadcn/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shadcn/ui/card';
import { PageTitle } from '@/shared/components/PageTitle';
import { PATH_HOME } from '@/shared/paths';

export default function RouteErrorBoundary() {
  const error = useRouteError();

  const description = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'An unexpected error occurred. Please try again.';

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full">
        <CardHeader>
          <PageTitle page="Something went wrong" />
          <CardTitle>Something went wrong</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link to={PATH_HOME} className={buttonVariants()}>
            Back to home
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
