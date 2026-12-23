import { MoonIcon, SunIcon } from 'lucide-react';
import { Link, Outlet, useNavigate } from 'react-router';
import { useLogout } from '@/api/generated/auth/auth';
import { endSession, useSession } from '@/shared/stores/session-store';
import { Button } from '@/shadcn/ui/button';
import { PATH_HOME, PATH_LOGIN } from '@/shared/paths';
import { toggleTheme, useTheme } from '@/shared/stores/theme-store';

/** Page frame: header with the app name, log out and theme toggle, page content below. */
export function AppShell() {
  const theme = useTheme();
  const session = useSession();
  const navigate = useNavigate();
  const logout = useLogout();

  // The local session ends even when the call fails: the user asked to leave.
  const handleLogout = () => {
    logout.mutate(
      { data: {} },
      {
        onSettled: () => {
          endSession('logout');
          void navigate(PATH_LOGIN);
        },
      },
    );
  };

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border flex items-center justify-between gap-2 border-b px-6 py-3">
        <Link to={PATH_HOME} className="font-heading text-lg font-semibold">
          ai-project-factory
        </Link>
        <div className="flex items-center gap-2">
          {session && (
            <Button variant="outline" onClick={handleLogout} disabled={logout.isPending}>
              Log out
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        <Outlet />
      </main>
    </div>
  );
}
