'use client';
import { useEffect, useRef } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useStore } from '@/lib/store';
import { step, tick, type Cur, type Fix, type Op } from '@/lib/stays';

/*
 * 📍 Android app only, when Settings › Location history is on: follows the phone's location (also in the background, with
 * Android's "Life Manager is using your location" notification) and saves where you stay 5+ minutes (lib/stays). The stay
 * being built is kept on the phone, so closing and reopening the app carries on.
 */
const BG = registerPlugin<any>('BackgroundGeolocation');
const CUR = 'lifemgr-loc-cur', STATUS = 'lifemgr-loc-status';
const readCur = (): Cur | null => { try { return JSON.parse(localStorage.getItem(CUR) || 'null'); } catch { return null; } };
const writeCur = (c: Cur | null) => { try { localStorage.setItem(CUR, JSON.stringify(c)); } catch {} };
/** what the tracker last said (shown in Settings): 'on', 'denied' or an error */
export const locStatus = () => { try { return localStorage.getItem(STATUS) || ''; } catch { return ''; } };
const setStatus = (s: string) => { try { localStorage.setItem(STATUS, s); } catch {} };

export const locTrackOn = (prof: any) => prof?.locTrack === 'on';

export function LocationTracker() {
  const { S, add, patch } = useStore();
  const on = locTrackOn(S.prof) && Capacitor.isNativePlatform();
  const api = useRef({ add, patch });
  api.current = { add, patch };
  useEffect(() => {
    if (!on) return;
    let cur = readCur(), id: string | null = null, alive = true, n = 0;
    const newId = () => Date.now() * 10 + (n++ % 10);
    const run = (r: { cur: Cur | null; ops: Op[] }) => {
      cur = r.cur; writeCur(cur);
      r.ops.forEach((o) => ('add' in o ? api.current.add('stay', o.add) : api.current.patch('stay', o.patch, o.changes)));
    };
    BG.addWatcher({ backgroundTitle: 'Life Manager', backgroundMessage: 'Noting where you spend your day (Settings › Location history)', requestPermissions: true, stale: false, distanceFilter: 50 }, (loc: any, err: any) => {
      if (err) { setStatus(err.code === 'NOT_AUTHORIZED' ? 'denied' : String(err.message || err.code || 'error')); return; }
      if (!loc) return;
      setStatus('on');
      const fix: Fix = { lat: loc.latitude, lon: loc.longitude, t: loc.time || Date.now(), acc: loc.accuracy };
      run(step(cur, fix, newId));
    }).then((w: string) => { if (alive) id = w; else BG.removeWatcher({ id: w }); }).catch((e: any) => setStatus(String(e?.message || e)));
    // still in one spot: no fixes come, so time is counted here
    const t = setInterval(() => run(tick(cur, Date.now(), newId)), 60e3);
    return () => { alive = false; clearInterval(t); if (id) BG.removeWatcher({ id }); };
  }, [on]);
  return null;
}
