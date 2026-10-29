/** Shown while the app starts: signing in and loading your data (also the first paint, before the app's script runs). */
export function Preloader() {
  return (
    <main className="preload" role="status" aria-live="polite">
      <img src="/logo.svg" alt="" width={56} height={56} />
      <span className="preload-spin" aria-hidden="true" />
      <span className="mu">Loading Life Manager…</span>
    </main>
  );
}
