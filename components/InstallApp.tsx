'use client';
import { useEffect } from 'react';

/**
 * Makes the app installable on Android (Chrome's "Install app" / "Add to Home screen") and usable offline, by
 * registering public/sw.js. Skipped in development (so code changes always show) and inside the Android app,
 * which already has every file on the phone.
 */
export function InstallApp() {
  useEffect(() => {
    const native = !!(window as any).Capacitor?.isNativePlatform?.();
    if (native || process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
