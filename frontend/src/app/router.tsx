import { createBrowserRouter, type RouteObject } from 'react-router';
import { AccessController } from '@/app/AccessController';
import { GuestOnly } from '@/app/GuestOnly';
import { RequireAuth } from '@/app/RequireAuth';
import { FullPageLoading } from '@/shared/components/FullPageLoading';
import { AppShell } from '@/shared/components/AppShell';
import RouteErrorBoundary from '@/shared/components/RouteErrorBoundary';
import {
  PATH_HOME,
  PATH_LOGIN,
  PATH_NOT_FOUND,
  PATH_SIGN_UP,
  PATH_SIGN_UP_COMPLETE,
} from '@/shared/paths';

// Exported apart from the router, so tests can render the same tree with createMemoryRouter.
export const routes: RouteObject[] = [
  {
    element: <AccessController />,
    HydrateFallback: FullPageLoading,
    children: [
      {
        element: <AppShell />,
        errorElement: <RouteErrorBoundary />,
        children: [
          {
            element: <RequireAuth />,
            children: [
              {
                path: PATH_HOME,
                lazy: () =>
                  import('@/modules/home/HomePage').then((m) => ({ Component: m.default })),
              },
            ],
          },
          {
            element: <GuestOnly />,
            children: [
              {
                path: PATH_LOGIN,
                lazy: () =>
                  import('@/modules/auth/LoginPage').then((m) => ({ Component: m.default })),
              },
              {
                path: PATH_SIGN_UP,
                lazy: () =>
                  import('@/modules/auth/SignUpPage').then((m) => ({ Component: m.default })),
              },
            ],
          },
          {
            path: PATH_SIGN_UP_COMPLETE,
            lazy: () =>
              import('@/modules/auth/SignUpCompletePage').then((m) => ({ Component: m.default })),
          },
          {
            path: PATH_NOT_FOUND,
            lazy: () =>
              import('@/modules/errors/NotFoundPage').then((m) => ({ Component: m.default })),
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
