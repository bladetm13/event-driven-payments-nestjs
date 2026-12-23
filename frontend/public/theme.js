/*
 * Sets the `dark` class on <html> before the first frame, so a dark-theme user sees no flash.
 * It must stay a classic blocking script (no module, defer or async) loaded in <head>.
 * It mirrors initialTheme() in src/shared/stores/theme-store.ts: change both together.
 * Files in public/ are copied as they are, so keep this plain browser JS with no imports.
 * `catch {` (ES2019) is used because the lint rules reject an unused catch variable.
 */
(function () {
  var theme;
  try {
    theme = localStorage.getItem('theme');
  } catch {
    // Storage can throw (blocked cookies, private mode): fall back to the system preference.
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  }
  document.documentElement.classList.toggle('dark', theme === 'dark');
})();
