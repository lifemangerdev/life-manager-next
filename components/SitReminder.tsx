'use client';
import { useEffect, useRef, useState } from 'react';
import { releasePopup, takePopup } from '@/lib/popupTurn';
import { remindersQuiet } from '@/lib/dnd';
import { useStore } from '@/lib/store';

/*
 * 🧍 Sedentary reminder: after working for a while without a break (an hour by default: Settings › Reminders), a
 * pop-up on whatever page you're on says to stand up and move. "Working" is using the app (typing, clicking,
 * scrolling) or a running Time Tracker timer; 5 minutes or more with neither counts as a break and starts over.
 * Not during Do not disturb. Kept across reloads.
 */
export const SIT_START = 'lifemgr-sit-start', SIT_LAST = 'lifemgr-sit-last';
const BREAK_MS = 5 * 60e3;
const read = (k: string) => { try { return +(localStorage.getItem(k) || 0) || 0; } catch { return 0; } };
const write = (k: string, v: number) => { try { localStorage.setItem(k, String(v)); } catch {} };

/** The sitting stretch after activity at `now`: a gap of 5 min or more since the last activity starts a new one. */
export function sitStep(start: number, last: number, now: number) {
  return !start || !last || now - last >= BREAK_MS ? { start: now, last: now } : { start, last: now };
}
/** Time to stand up? `every` minutes of the stretch (0: off), and not snoozed. */
export const sitDue = (start: number, now: number, every: number, snoozeUntil: number) => !!every && !!start && now >= snoozeUntil && now - start >= every * 60e3;

export function SitReminder() {
  const { S } = useStore();
  const raw = S.prof?.sitEvery;
  const every = raw === 'off' ? 0 : +(raw || 60);
  const [open, setOpen] = useState(false);
  const snooze = useRef(0);
  const live = useRef({ prof: S.prof, run: S.ttRun });
  live.current = { prof: S.prof, run: S.ttRun };
  useEffect(() => {
    if (!every) return;
    const mark = () => { const s = sitStep(read(SIT_START), read(SIT_LAST), Date.now()); write(SIT_START, s.start); write(SIT_LAST, s.last); };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    let lastMark = 0;
    const onAct = () => { const n = Date.now(); if (n - lastMark > 15e3) { lastMark = n; mark(); } };
    evs.forEach((e) => window.addEventListener(e, onAct, { passive: true }));
    mark();
    const t = setInterval(() => {
      const now = Date.now();
      if (live.current.run) mark(); // a running timer: you're working
      const start = read(SIT_START), last = read(SIT_LAST);
      if (now - last >= BREAK_MS) return; // away: already a break
      if (remindersQuiet(live.current.prof, live.current.run)) return;
      if (sitDue(start, now, every, snooze.current) && takePopup('sit')) {
        setOpen(true);
        if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try { new Notification('🧍 Time to stand up', { body: `You've been at it for ${Math.round((now - start) / 60e3)} minutes. Stretch, walk, drink some water.` }); } catch {}
        }
      }
    }, 30e3);
    return () => { evs.forEach((e) => window.removeEventListener(e, onAct)); clearInterval(t); };
  }, [every]);
  // 🪧 closed (or gone): the next reminder may take its turn
  useEffect(() => (open ? () => releasePopup('sit') : undefined), [open]);
  if (!open) return null;
  const mins = Math.round((Date.now() - read(SIT_START)) / 60e3);
  const took = () => { const n = Date.now(); write(SIT_START, n); write(SIT_LAST, n); snooze.current = 0; setOpen(false); };
  const later = () => { snooze.current = Date.now() + 10 * 60e3; setOpen(false); };
  return (
    <div className="mood-ask sit-ask" role="dialog" aria-label="Time to stand up">
      <div className="mood-ask-h"><b>🧍 Time to stand up</b><button type="button" className="x" aria-label="Remind me in 10 minutes" onClick={later}>✕</button></div>
      <p style={{ margin: '4px 0 10px' }}>You’ve been working for <b>{mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}` : `${mins} min`}</b> without a break. Stand up, stretch, walk a little and drink some water 💧</p>
      <div className="mood-ask-act"><button type="button" className="btn" onClick={took}>✅ I took a break</button><button type="button" className="fclear" onClick={later}>⏰ In 10 min</button></div>
    </div>
  );
}
