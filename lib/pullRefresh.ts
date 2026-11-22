/*
 * ↻ Pull to refresh (Android app and the installed home-screen app, which have no browser pull-to-refresh): at the top of
 * the page, pull down and let go past PULL_AT to reload. Not while a pop-up is open, inside a list scrolled down, or on a
 * sideways swipe.
 */
export const PULL_AT = 70, PULL_MAX = 110;
/** how far the indicator comes down for a finger moved `dy` (it slows as it goes) */
export const pullDist = (dy: number) => Math.min(PULL_MAX, Math.max(0, dy) * 0.5);
/** whether a touch here can start a pull: the page and every box it's in are at their top, and no pop-up is open */
export function canPull(target: EventTarget | null, doc: Document = document): boolean {
  if ((doc.scrollingElement?.scrollTop || 0) > 0 || window.scrollY > 0) return false;
  if (doc.querySelector('.modal-bg, [aria-modal="true"], .tt-focus')) return false;
  for (let el = target as HTMLElement | null; el && el !== doc.body; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
    if (el.matches?.('input, textarea, select, [contenteditable="true"], .gmap-box, canvas')) return false;
  }
  return true;
}
