import { create } from 'zustand';

type Theme = 'light' | 'dark';

const STORAGE_KEY = 'theme';

function isTheme(value: string | null): value is Theme {
  return value === 'light' || value === 'dark';
}

function prefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/**
 * The stored theme, else the system preference. Exported for its unit test.
 * The script public/theme.js mirrors this function: a change to one changes the other.
 */
export function initialTheme(): Theme {
  if (typeof window === 'undefined') {
    return 'light';
  }
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (isTheme(stored)) {
    return stored;
  }
  return prefersDark() ? 'dark' : 'light';
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

// No persist middleware: its JSON storage would drop the raw value saved by returning users.
const useThemeStore = create<{ theme: Theme }>()(() => ({ theme: initialTheme() }));

// Applied when the module loads, so the first frame of the app shows the saved theme.
if (typeof document !== 'undefined') {
  applyTheme(useThemeStore.getState().theme);
}

export function useTheme(): Theme {
  return useThemeStore((state) => state.theme);
}

export function toggleTheme(): void {
  const next: Theme = useThemeStore.getState().theme === 'dark' ? 'light' : 'dark';
  useThemeStore.setState({ theme: next });
  applyTheme(next);
  window.localStorage.setItem(STORAGE_KEY, next);
}
