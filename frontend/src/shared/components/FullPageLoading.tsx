/**
 * The whole-viewport "we cannot show the page yet" state.
 *
 * Two callers, and they are different moments of the same first paint:
 *   - `AccessController` — the session bootstrap has not answered yet, so no route can decide
 *     whether this visitor may see it.
 *   - the router's `HydrateFallback` — the matched route's lazy chunk is still downloading.
 *
 * Without the second one, react-router renders NOTHING for the initial navigation (every route
 * in this app is lazy), which is a blank white page for as long as the chunk takes, and a
 * `No HydrateFallback element provided` warning in development.
 *
 * `role="status"` so the wait is announced rather than being silence for a screen reader.
 */
export function FullPageLoading() {
  return (
    <div
      role="status"
      className="text-muted-foreground flex min-h-screen items-center justify-center"
    >
      Loading…
    </div>
  );
}
