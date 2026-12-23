import { Navigate, Outlet } from 'react-router';
import { useSession } from '@/shared/stores/session-store';
import { PATH_HOME } from '@/shared/paths';

/** Route wrapper: a logged-in user is sent home. */
export function GuestOnly() {
  const session = useSession();
  if (session) return <Navigate to={PATH_HOME} replace />;
  return <Outlet />;
}
