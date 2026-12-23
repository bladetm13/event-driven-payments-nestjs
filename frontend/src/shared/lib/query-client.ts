import { QueryClient } from '@tanstack/react-query';

// Created once per app load (see react-best-practices: advanced-init-once).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
