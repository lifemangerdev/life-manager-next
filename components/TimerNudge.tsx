'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { RUN_KEY } from '@/lib/timerCore';
import { chime } from '@/lib/countdown';
import { remindersQuiet } from '@/lib/dnd';
import { releasePopup, takePopup } from '@/lib/popupTurn';
import { toMin } from '@/lib/water';

/**
 * ⏱️ No Time Tracker timer running for 5 minutes (while you're awake, outside do-not-disturb): a "No timer running" card
 * that keeps chiming (every 20 s, with a buzz) until a timer starts. ▶ Start opens the Time Tracker; Not now hushes it
 * and starts the 5 minutes again. In the Android app the phone also gets a notification every 5 minutes (for an hour)
 * until a timer starts, even with the app in the background.
 */
export const IDLE_MIN = 5;
const RING_SEC = 20;
const IDLE = 'lifemgr-tt-idle';
const NOTE_IDS = Array.from({ length: 12 }, (_, i) => 7_302 + i);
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
  const live = useRef({ wake, sleep, prof: S.prof, run });
  live.current = { wake, sleep, prof: S.prof, run };
  const quiet = (d: Date) => !awakeAt(minsNow(d), live.current.wake, live.current.sleep) || remindersQuiet(live.current.prof, live.current.run);
  // 📱 the phone's own notifications: every 5 minutes from the idle mark, for an hour (cancelled when a timer starts)
  const schedulePhone = () => {
    if (!native()) return;
    import('@capacitor/local-notifications').then(async ({ LocalNotifications }) => {
      try {
        await LocalNotifications.cancel({ notifications: NOTE_IDS.map((id) => ({ id })) });
        const since = get(IDLE);
        if (S[RUN_KEY]?.start || !since) return;
        const first = new Date(since).getTime() + IDLE_MIN * 60_000;
        const at = NOTE_IDS.map((id, i) => ({ id, d: new Date(Math.max(first, Date.now() + 5_000) + i * IDLE_MIN * 60_000) })).filter((x) => !quiet(x.d));
        if (!at.length) return;
        if ((await LocalNotifications.checkPermissions()).display !== 'granted') await LocalNotifications.requestPermissions();
        await LocalNotifications.schedule({ notifications: at.map(({ id, d }) => ({ id, title: '⏱️ No timer running', body: 'Nothing is being tracked. What are you doing now?', schedule: { at: d, allowWhileIdle: true } })) });
      } catch {}
    }).catch(() => {});
  };
  // idle since the timer stopped (or since the app opened with none running)
  useEffect(() => {
    if (run?.start) { set(IDLE, ''); setShow(false); }
    else if (!get(IDLE)) set(IDLE, new Date().toISOString());
    schedulePhone();
  }, [run?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  // in the app: due after 5 idle minutes (checked every few seconds)
  useEffect(() => {
    if (run?.start) return;
    const check = () => {
      const since = get(IDLE), d = new Date();
      if (!since || Date.now() - new Date(since).getTime() < IDLE_MIN * 60_000 || quiet(d) || !takePopup('idle')) return;
      setShow(true);
    };
    check();
    const t = setInterval(check, 5000);
    return () => clearInterval(t);
  }, [run?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🔔 while it shows: a chime (and a buzz) straight away, then every 20 seconds
  useEffect(() => {
    if (!show || run?.start) return;
    const ring = () => {
      if (quiet(new Date())) return;
      chime();
      try { navigator.vibrate?.([200, 100, 200]); } catch {}
      if (document.hidden && !native() && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification('⏱️ No timer running', { body: 'Nothing is being tracked. What are you doing now?', tag: 'lm-no-timer' }); } catch {}
      }
    };
    ring();
    const t = setInterval(ring, RING_SEC * 1000);
    return () => clearInterval(t);
  }, [show, run?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (show ? () => releasePopup('idle') : undefined), [show]);
  // Not now: quiet, and the 5 minutes start again
  // ▶ Start: a minute to start one before it asks again
  const later = () => { set(IDLE, new Date().toISOString()); setShow(false); schedulePhone(); };
  if (!show || run?.start) return null;
  return (
    <div className="mood-ask tt-nudge" role="alertdialog" aria-label="No timer running">
      <div className="mood-ask-h"><b>⏱️ No timer running</b><button type="button" className="x" aria-label="Not now" onClick={later}>✕</button></div>
      <p style={{ margin: '4px 0 8px' }}>Nothing has been tracked for {IDLE_MIN}+ minutes. What are you doing now?</p>
      <div className="mood-ask-act">
        <button type="button" className="btn" onClick={() => { set(IDLE, new Date(Date.now() - (IDLE_MIN - 1) * 60_000).toISOString()); setShow(false); go?.('timer', 'x'); }}>▶ Start a timer</button>
        <button type="button" className="fclear" onClick={later}>Not now</button>
      </div>
    </div>
  );
}
