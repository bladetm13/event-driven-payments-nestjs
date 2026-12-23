import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';

/**
 * Renders a route tree at `entry` with the app providers, for tests of redirects and navigation.
 * Returns the router, so a test can read `router.state.location`.
 * `strict` wraps the tree in StrictMode, like main.tsx does.
 */
export function renderRoutes(
  routes: RouteObject[],
  entry: string,
  options: { strict?: boolean } = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [entry] });
  const tree = (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  const result = render(options.strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { router, ...result };
}
