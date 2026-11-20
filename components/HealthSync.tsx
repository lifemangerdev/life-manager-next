'use client';
import { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useStore } from '@/lib/store';
import { HC_TYPES, syncOps, type HcType } from '@/lib/healthConnect';

/*
 * ❤️ Health Connect sync (Android app): once connected (Physical › ❤️ Health Connect), it reads the last days' data when
 * the app opens, comes back to the front, and every 30 minutes, and files it (lib/healthConnect). The first sync reads
 * 30 days back; later ones from 2 days before the last.
 */
const HC = registerPlugin<any>('HealthConnect');
const LAST = 'lifemgr-hc-last', STATUS = 'lifemgr-hc-status';
const get = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
export const hcOn = (prof: any) => prof?.hc === 'on';
export const hcNative = () => Capacitor.isNativePlatform();
export const hcLast = () => +get(LAST) || 0;
export const hcStatus = () => get(STATUS);
const listeners = new Set<() => void>();
const say = (s: string) => { set(STATUS, s); listeners.forEach((f) => f()); };
/** re-render when the sync says something */
export function useHcStatus() {
  const [, n] = useState(0);
  useEffect(() => { const f = () => n((x) => x + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return { status: hcStatus(), last: hcLast() };
}

/** is Health Connect on this phone: 'Available', 'NotInstalled' or 'NotSupported' */
export async function hcAvailability(): Promise<string> {
  try { return (await HC.checkAvailability()).availability; } catch (e: any) { return String(e?.message || 'NotSupported'); }
}
/** asks for read access to everything Physical uses; true when allowed (some is enough) */
export async function hcConnect(): Promise<boolean> {
  const r = await HC.requestHealthPermissions({ read: [...HC_TYPES], write: [], history: true });
  return (r.grantedPermissions || []).length > 0;
}
export const hcOpenSettings = () => HC.openHealthConnectSetting().catch(() => {});

let running = false;
/** reads and files the data; `syncNow` from the page (🔄 Sync now) uses the same */
export async function hcSync(lists: (k: string) => any[], add: (k: string, r: any) => void, patch: (k: string, id: any, c: any) => void, full = false) {
  if (running) return;
  running = true;
  say('syncing');
  try {
    const { grantedPermissions = [] } = await HC.checkHealthPermissions({ read: [...HC_TYPES], write: [] });
    const allowed = HC_TYPES.filter((t) => grantedPermissions.some((p: string) => p.endsWith(PERM[t])));
    if (!allowed.length) { say('denied'); return; }
    const from = new Date(full || !hcLast() ? Date.now() - 30 * 864e5 : hcLast() - 2 * 864e5);
    from.setHours(0, 0, 0, 0);
    const recs: Partial<Record<HcType, any[]>> = {};
    for (const type of allowed) {
      const all: any[] = [];
      let pageToken: string | undefined;
      do {
        const r = await HC.readRecords({ type, timeRangeFilter: { type: 'between', startTime: from, endTime: new Date() }, pageSize: 1000, pageToken, failSafe: { mode: 'inProcess' } });
        all.push(...(r.records || []));
        pageToken = r.pageToken || undefined;
      } while (pageToken && all.length < 20000);
      recs[type] = all;
    }
    let n = 0;
    const base = Date.now() * 100;
    const ops = syncOps(recs, lists, () => base + n++);
    ops.forEach((o) => ('add' in o ? add(o.add[0], o.add[1]) : patch(o.patch[0], o.patch[1], o.patch[2])));
    set(LAST, String(Date.now()));
    say(`ok:${ops.length}`);
  } catch (e: any) {
    say(`error:${String(e?.message || e)}`);
  } finally { running = false; }
}
// the Health Connect permission each record type needs (READ_…)
const PERM: Record<HcType, string> = { Steps: 'READ_STEPS', Distance: 'READ_DISTANCE', ActiveCaloriesBurned: 'READ_ACTIVE_CALORIES_BURNED', TotalCaloriesBurned: 'READ_TOTAL_CALORIES_BURNED', FloorsClimbed: 'READ_FLOORS_CLIMBED', HeartRateSeries: 'READ_HEART_RATE', RestingHeartRate: 'READ_RESTING_HEART_RATE', OxygenSaturation: 'READ_OXYGEN_SATURATION', BloodPressure: 'READ_BLOOD_PRESSURE', BodyFat: 'READ_BODY_FAT', RespiratoryRate: 'READ_RESPIRATORY_RATE', Hydration: 'READ_HYDRATION', ExerciseSession: 'READ_EXERCISE', SleepSession: 'READ_SLEEP', Weight: 'READ_WEIGHT', Height: 'READ_HEIGHT', Vo2Max: 'READ_VO2_MAX' };

/** runs in the background of every page (ShellRuntime) */
export function HealthSync() {
  const { S, list, add, patch } = useStore();
  const on = hcOn(S.prof) && hcNative();
  const api = useRef({ list, add, patch });
  api.current = { list, add, patch };
  useEffect(() => {
    if (!on) return;
    const run = () => hcSync((k) => api.current.list(k), (k, r) => api.current.add(k, r), (k, id, c) => api.current.patch(k, id, c));
    const first = setTimeout(run, 4000); // after the data has loaded
    const t = setInterval(run, 30 * 60e3);
    const vis = () => { if (document.visibilityState === 'visible' && Date.now() - hcLast() > 10 * 60e3) run(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearTimeout(first); clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [on]);
  return null;
}
