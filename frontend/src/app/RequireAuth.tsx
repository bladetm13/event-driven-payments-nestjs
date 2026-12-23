import { Navigate, Outlet } from 'react-router';
import { useSession } from '@/shared/stores/session-store';
import { PATH_LOGIN } from '@/shared/paths';

/** Route wrapper: a guest is sent to the login page. */
export function RequireAuth() {
  const session = useSession();
  if (!session) return <Navigate to={PATH_LOGIN} replace />;
  return <Outlet />;
}
