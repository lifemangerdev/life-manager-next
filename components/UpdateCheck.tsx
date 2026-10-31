'use client';
import { useEffect, useState } from 'react';

/** The build a page came from, as Next.js writes it into the page's data; every deploy has a new one. */
export const buildIdOf = (text: string) => text.match(/\\?"b\\?":\\?"([\w-]{10,})/)?.[1] || '';

/**
 * The app is one page, so a tab left open keeps running the version it loaded. Every few minutes (and when you come
 * back to the tab) this asks the site for its current page; when that's from a different build, a banner offers to reload.
 * Skipped in development and inside the Android app, whose files are on the phone.
 */
export function UpdateCheck() {
  const [ready, setReady] = useState(false);
  // the app loaded fine: a later stale-chunk crash may reload itself again (app/error.tsx)
  useEffect(() => { const t = setTimeout(() => { try { sessionStorage.removeItem('lifemgr-chunk-reload'); } catch {} }, 15000); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || (window as any).Capacitor?.isNativePlatform?.()) return;
    const mine = buildIdOf(Array.from(document.scripts).map((s) => s.textContent || '').join(' '));
    if (!mine) return;
    const check = async () => {
      try {
        const live = buildIdOf(await (await fetch('/', { cache: 'no-store' })).text());
        if (live && live !== mine) setReady(true);
      } catch {} // offline: try again later
    };
    const onShow = () => { if (document.visibilityState === 'visible') check(); };
    const i = setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('focus', check);
    check();
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', onShow); window.removeEventListener('focus', check); };
  }, []);
  if (!ready) return null;
  return (
    <div className="upd" role="status">
      <span>✨ A new version of Life Manager is ready.</span>
      <button type="button" className="btn" onClick={() => location.reload()}>Reload</button>
      <button type="button" className="x" aria-label="Later" title="Later" onClick={() => setReady(false)}>✕</button>
    </div>
  );
}
