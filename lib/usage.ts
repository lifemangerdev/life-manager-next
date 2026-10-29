'use client';
import { useEffect, useState } from 'react';
import { today } from './util';

/* ---------- Time spent in this app ----------
 * Counted only while the page is visible and someone is active (input in the last 5 minutes).
 * Kept in its own localStorage key, so ticking every few seconds doesn't re-render the whole app.
 * Shape: { [YYYY-MM-DD]: { t: seconds, s: { [section]: seconds } } }
 */
export const USAGE_KEY = 'lifemgr-usage';
const TICK = 10; // seconds
const IDLE = 5 * 60 * 1000;

export type UsageDay = { t: number; s: Record<string, number>; b?: number; sb?: Record<string, number> };
export type Usage = Record<string, UsageDay>;

export const readUsage = (): Usage => {
  try { return JSON.parse(localStorage.getItem(USAGE_KEY) || '{}') || {}; } catch { return {}; }
};
export const writeUsage = (u: Usage) => {
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch {}
};

/** Count time in `section` while the app is in use. Call once, from the shell. */
export function useUsageTracker(section: string) {
  useEffect(() => {
    let last = Date.now();
    const active = () => { last = Date.now(); };
    const evs = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'wheel'];
    evs.forEach((e) => window.addEventListener(e, active, { passive: true }));
    const i = setInterval(() => {
      if (document.visibilityState !== 'visible' || Date.now() - last > IDLE) return;
      const u = readUsage(), d = today();
      const day = u[d] || { t: 0, s: {} };
      day.t += TICK;
      day.s[section] = (day.s[section] || 0) + TICK;

      if (typeof window !== 'undefined') {
        const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        const cursor = Number(sessionStorage.getItem('lifemgr-resource-cursor') || 0);
        const newEntries = entries.slice(cursor);
        const bytes = newEntries.reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0);
        sessionStorage.setItem('lifemgr-resource-cursor', String(entries.length));
        if (bytes > 0) {
          day.b = (day.b || 0) + bytes;
          day.sb = day.sb || {};
          day.sb[section] = (day.sb[section] || 0) + bytes;
        }
      }
      u[d] = day;
      writeUsage(u);
    }, TICK * 1000);
    return () => { clearInterval(i); evs.forEach((e) => window.removeEventListener(e, active)); };
  }, [section]);
}

/** The usage record, refreshed every few seconds for live totals. */
export function useUsage() {
  const [u, setU] = useState<Usage>({});
  useEffect(() => {
    setU(readUsage());
    const i = setInterval(() => setU(readUsage()), TICK * 1000);
    return () => clearInterval(i);
  }, []);
  return u;
}
