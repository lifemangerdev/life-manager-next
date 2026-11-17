'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { RUN_KEY } from '@/lib/timerCore';
import { chime } from '@/lib/countdown';
import { dndOn } from '@/lib/dnd';
import { releasePopup, takePopup } from '@/lib/popupTurn';
import { toMin } from '@/lib/water';

/**
 * ⏱️ No Time Tracker timer running for 5 minutes (while you're awake, outside do-not-disturb): one chime and a
 * "No timer running" card with ▶ Start, so untracked time gets noticed. Once per idle stretch: starting a timer re-arms
 * it. In the Android app the phone also gets a notification at that moment, even when the app is in the background.
 */
export const IDLE_MIN = 5;
const IDLE = 'lifemgr-tt-idle', SEEN = 'lifemgr-tt-idle-seen';
const NOTE_ID = 7_302;
const native = () => typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();
const get = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
const minsNow = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** Awake now: between wake-up and sleep (today's schedule Wake up / Sleep, else Settings › Reminders). */
export const awakeAt = (now: number, wake: number, sleep: number) => (sleep > wake ? now >= wake && now < sleep : now >= wake || now < sleep);

export function TimerNudge({ go }: { go?: (tab: string, sub: string) => void }) {
  const { S, list } = useStore();
  const run = S[RUN_KEY];
  const [show, setShow] = useState(false);
  const sched = [...list('sch'), ...list('schi')];
  const timeOf = (re: RegExp) => sched.map((r: any) => (re.test(String(r.title || '')) ? toMin(r.from) : null)).find((m: any) => m !== null) ?? null;
  const wake = timeOf(/\bwake/i) ?? toMin(S.prof?.wakeAt || '07:00')!;
  const sleep = timeOf(/\b(sleep|bed ?time|go to bed)\b/i) ?? toMin(S.prof?.sleepAt || '23:00')!;
  const live = useRef({ wake, sleep, prof: S.prof });
  live.current = { wake, sleep, prof: S.prof };
  // idle since the timer stopped (or since the app opened with none running)
  useEffect(() => {
    if (run?.start) { set(IDLE, ''); setShow(false); }
    else if (!get(IDLE)) set(IDLE, new Date().toISOString());
    // 📱 the phone's own notification when 5 idle minutes are up (cancelled when a timer starts)
    if (!native()) return;
    import('@capacitor/local-notifications').then(async ({ LocalNotifications }) => {
      try {
        await LocalNotifications.cancel({ notifications: [{ id: NOTE_ID }] });
        const since = get(IDLE), at = since ? new Date(since).getTime() + IDLE_MIN * 60_000 : 0;
        if (run?.start || !at || at <= Date.now() || get(SEEN) === since) return;
        const d = new Date(at), L = live.current;
        if (!awakeAt(minsNow(d), L.wake, L.sleep) || dndOn(L.prof || {}, d)) return;
        if ((await LocalNotifications.checkPermissions()).display !== 'granted') await LocalNotifications.requestPermissions();
        await LocalNotifications.schedule({ notifications: [{ id: NOTE_ID, title: '⏱️ No timer running', body: `Nothing tracked for ${IDLE_MIN} minutes. What are you doing now?`, schedule: { at: d, allowWhileIdle: true } }] });
      } catch {}
    }).catch(() => {});
  }, [run?.start]);
  // in the app: checked every few seconds
  useEffect(() => {
    if (run?.start) return;
    const check = () => {
      const since = get(IDLE), d = new Date(), L = live.current;
      if (!since || get(SEEN) === since || Date.now() - new Date(since).getTime() < IDLE_MIN * 60_000) return;
      if (!awakeAt(minsNow(d), L.wake, L.sleep) || dndOn(L.prof || {}, d) || !takePopup('idle')) return;
      set(SEEN, since);
      chime();
      try { navigator.vibrate?.([200, 100, 200]); } catch {}
      if (document.hidden && !native() && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification('⏱️ No timer running', { body: `Nothing tracked for ${IDLE_MIN} minutes.` }); } catch {}
      }
      setShow(true);
    };
    check();
    const t = setInterval(check, 5000);
    return () => clearInterval(t);
  }, [run?.start]);
  useEffect(() => (show ? () => releasePopup('idle') : undefined), [show]);
  if (!show || run?.start) return null;
  return (
    <div className="mood-ask tt-nudge" role="alertdialog" aria-label="No timer running">
      <div className="mood-ask-h"><b>⏱️ No timer running</b><button type="button" className="x" aria-label="Not now" onClick={() => setShow(false)}>✕</button></div>
      <p style={{ margin: '4px 0 8px' }}>Nothing has been tracked for {IDLE_MIN}+ minutes. What are you doing now?</p>
      <div className="mood-ask-act">
        <button type="button" className="btn" onClick={() => { setShow(false); go?.('timer', 'x'); }}>▶ Start a timer</button>
        <button type="button" className="fclear" onClick={() => setShow(false)}>Not now</button>
      </div>
    </div>
  );
}
