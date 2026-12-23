import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { PATH_LOGIN } from '@/shared/paths';
import { onSessionEnd } from '@/shared/stores/session-store';

/**
 * Reacts to the end of a session. Every reason drops the query cache, so the next user of the
 * browser never sees the data of the previous one. Only `account_blocked` navigates: `logout`
 * navigates in the header, and `refresh_failed` is handled by `RequireAuth` (a guest on a public
 * page stays there).
 */
export function SessionEndHandler() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(
    () =>
      onSessionEnd((reason) => {
        queryClient.clear();
        if (reason === 'account_blocked') void navigate(PATH_LOGIN, { replace: true });
      }),
    [queryClient, navigate],
  );

  return null;
}
