'use client';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { RUN_KEY, stopTimer } from '@/lib/timerCore';
import { chime } from '@/lib/countdown';

/**
 * ⏺ A Time Tracker timer that has been running for 5 minutes: one chime and a "still running" card (and, in the
 * Android app, a phone notification even when the app is in the background), once per timer, so one left on by mistake
 * gets noticed. Keep it going, or ⏹ stop and save it.
 */
export const NUDGE_MIN = 5;
const SEEN = 'lifemgr-tt-nudged';
const NOTE_ID = 7_302;
const native = () => typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();
const read = () => { try { return localStorage.getItem(SEEN) || ''; } catch { return ''; } };

export function TimerNudge() {
  const { S, add, setKey } = useStore();
  const run = S[RUN_KEY];
  const [show, setShow] = useState(false);
  // 📱 the phone's own notification at the 5-minute mark (cancelled when the timer stops)
  useEffect(() => {
    if (!native()) return;
    const at = run?.start ? new Date(run.start).getTime() + NUDGE_MIN * 60_000 : 0;
    import('@capacitor/local-notifications').then(async ({ LocalNotifications }) => {
      try {
        await LocalNotifications.cancel({ notifications: [{ id: NOTE_ID }] });
        if (!at || at <= Date.now()) return;
        if ((await LocalNotifications.checkPermissions()).display !== 'granted') await LocalNotifications.requestPermissions();
        await LocalNotifications.schedule({ notifications: [{ id: NOTE_ID, title: `⏺ Timer running: ${run.task || 'Timer'}`, body: `${NUDGE_MIN} minutes so far. Stop it in the app if you're done.`, schedule: { at: new Date(at), allowWhileIdle: true } }] });
      } catch {}
    }).catch(() => {});
  }, [run?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  // in the app: checked every few seconds
  useEffect(() => {
    if (!run?.start) { setShow(false); return; }
    const check = () => {
      if (Date.now() - new Date(run.start).getTime() < NUDGE_MIN * 60_000 || read() === run.start) return;
      try { localStorage.setItem(SEEN, run.start); } catch {}
      chime();
      try { navigator.vibrate?.([200, 100, 200]); } catch {}
      if (document.hidden && !native() && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification(`⏺ Timer running: ${run.task || 'Timer'}`, { body: `${NUDGE_MIN} minutes so far.` }); } catch {}
      }
      setShow(true);
    };
    check();
    const t = setInterval(check, 5000);
    return () => clearInterval(t);
  }, [run?.start]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show || !run) return null;
  return (
    <div className="mood-ask tt-nudge" role="alertdialog" aria-label="Timer still running">
      <div className="mood-ask-h"><b>⏺ Timer still running</b><button type="button" className="x" aria-label="Keep it going" onClick={() => setShow(false)}>✕</button></div>
      <p style={{ margin: '4px 0 8px' }}><b>{run.task || 'Timer'}</b> has been timing for {NUDGE_MIN}+ minutes.</p>
      <div className="mood-ask-act">
        <button type="button" className="btn" onClick={() => setShow(false)}>▶ Keep going</button>
        <button type="button" className="fclear" onClick={() => { stopTimer(run, add, setKey); setShow(false); }}>⏹ Stop and save</button>
      </div>
    </div>
  );
}
