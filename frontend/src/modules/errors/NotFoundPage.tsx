import { Link } from 'react-router';

import { buttonVariants } from '@/shadcn/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shadcn/ui/card';
import { PageTitle } from '@/shared/components/PageTitle';
import { PATH_HOME } from '@/shared/paths';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full">
        <CardHeader>
          <PageTitle page="Page not found" />
          <CardTitle>Page not found</CardTitle>
          <CardDescription>
            The page you are looking for does not exist or was moved.
          </CardDescription>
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
