'use client';
import { useEffect, useState } from 'react';
import { Popup } from './ui';

/**
 * Makes the app installable (Chrome / Edge "Install app", Android "Add to Home screen", iPhone "Add to Home Screen")
 * by registering public/sw.js. Skipped in development (so code changes always show) and inside the Android app,
 * which already has every file on the phone.
 */
export function InstallApp() {
  useEffect(() => {
    if (isNative() || process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}

const isNative = () => typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();
const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true);

// Chrome / Edge / Android fire this once, often before the app has drawn anything, so it's kept here for the button
let deferred: any = null;
let installed = false;
const subs = new Set<() => void>();
const changed = () => subs.forEach((f) => f());
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; changed(); });
  window.addEventListener('appinstalled', () => { deferred = null; installed = true; changed(); });
}

type Platform = 'ios' | 'mac-safari' | 'android' | 'desktop';
const platform = (): Platform => {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPadOS says Mac
  if (ios) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return 'mac-safari';
  return 'desktop';
};

export function useInstall() {
  const [, render] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const f = () => render((n) => n + 1);
    subs.add(f);
    setReady(true);
    return () => { subs.delete(f); };
  }, []);
  // nothing to offer before the browser is known, inside the Android app, or once it's installed / opened as the app
  const show = ready && !isNative() && !installed && !isStandalone();
  const install = async () => {
    if (!deferred) return false;
    deferred.prompt();
    const { outcome } = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (outcome === 'accepted') installed = true;
    deferred = null;
    changed();
    return true;
  };
  return { show, install };
}

const STEPS: Record<Platform, [string, string[]]> = {
  ios: ['On iPhone or iPad (Safari)', ['Tap the Share button (the square with an arrow ⬆️) in the toolbar.', 'Scroll down and tap “Add to Home Screen” ➕.', 'Tap “Add”. Life Manager now opens from your Home Screen like an app.']],
  'mac-safari': ['On Mac (Safari)', ['In the menu bar choose File › Add to Dock (or tap Share ⬆️ › Add to Dock).', 'Click “Add”. Life Manager opens from the Dock and Launchpad in its own window.']],
  android: ['On Android', ['Open the browser menu (⋮ at the top right).', 'Tap “Install app” or “Add to Home screen”.', 'Tap “Install”. Life Manager now has its own icon in your app drawer.']],
  desktop: ['On a computer (Chrome or Edge)', ['Click the install icon at the right end of the address bar, or open the menu (⋮ or …) › “Install Life Manager” / “Apps › Install this site as an app”.', 'Click “Install”. Life Manager opens in its own window and from your Start menu, Dock or Launchpad.', 'Firefox on a computer can’t install web apps: open this site in Chrome or Edge instead.']],
};

/** "Install app" button: the browser's own install prompt where there is one, otherwise how to do it on this device. */
export function InstallButton({ className, label = '📲 Install app', compact }: { className?: string; label?: string; compact?: boolean }) {
  const { show, install } = useInstall();
  const [help, setHelp] = useState(false);
  if (!show) return null;
  const p = platform();
  return (
    <>
      <button type="button" className={className} title="Install Life Manager as an app on this device" aria-label="Install app" onClick={async () => { if (!(await install())) setHelp(true); }}>
        {compact ? '📲' : label}
      </button>
      {help ? (
        <Popup title="📲 Install Life Manager" onClose={() => setHelp(false)}>
          <p className="mu" style={{ marginTop: 0 }}>Install it to open Life Manager from your Home Screen, Dock or Start menu in its own window, without the browser around it.</p>
          {[p, ...(Object.keys(STEPS) as Platform[]).filter((x) => x !== p)].map((k, i) => (
            <details key={k} open={i === 0} style={{ marginBottom: 8 }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{STEPS[k][0]}{i === 0 ? ' · this device' : ''}</summary>
              <ol style={{ margin: '6px 0 0', paddingLeft: 22 }}>{STEPS[k][1].map((s) => <li key={s} style={{ marginBottom: 4 }}>{s}</li>)}</ol>
            </details>
          ))}
        </Popup>
      ) : null}
    </>
  );
}
