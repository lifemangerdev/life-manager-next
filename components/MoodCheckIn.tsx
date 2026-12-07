'use client';
import { useEffect, useRef, useState } from 'react';
import { releasePopup, takePopup } from '@/lib/popupTurn';
import { MOODS } from '@/lib/config';
import { remindersQuiet } from '@/lib/dnd';
import { useStore } from '@/lib/store';
import { today } from '@/lib/util';

/*
 * 😊 "How are you feeling?" — a check-in on whatever page you're on, every few hours (3 by default: Settings ›
 * Reminders), between 9 AM and 10 PM: about 4 a day, enough to see patterns without nagging. Not when you logged one
 * in that time, nor during Do not disturb. Later asks again in an hour; Not today waits for tomorrow.
 */
const ASKED = 'lifemgr-mood-asked', SNOOZE = 'lifemgr-mood-snooze';
const read = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Due now? `every` hours since the last check-in (asked or logged), 9 AM–10 PM, not snoozed. */
export function moodDue(now: Date, every: number, lastLogged: number, lastAsked: number, snoozeUntil: number) {
  const h = now.getHours();
  if (!every || h < 9 || h >= 22 || now.getTime() < snoozeUntil) return false;
  return now.getTime() - Math.max(lastLogged, lastAsked) >= every * 3600e3;
}

export function MoodCheckIn() {
  const { S, list, add } = useStore();
  const every = S.prof?.moodEvery === 'off' ? 0 : +(S.prof?.moodEvery || 3);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const rows = list('mood');
  // the latest data, read by the timer without restarting it on every change
  const live = useRef({ rows, prof: S.prof, run: S.ttRun });
  live.current = { rows, prof: S.prof, run: S.ttRun };
  useEffect(() => {
    if (!every) return;
    const check = () => {
      const now = new Date(), { rows, prof, run } = live.current;
      const lastLogged = rows.reduce((a: number, r: any) => Math.max(a, Date.parse(r.created || `${r.date}T${r.time || '12:00'}`) || 0), 0);
      if (!remindersQuiet(prof, run) && moodDue(now, every, lastLogged, +read(ASKED) || 0, +read(SNOOZE) || 0) && takePopup('mood')) { write(ASKED, String(now.getTime())); setOpen(true); }
    };
    const first = setTimeout(check, 20000);
    const t = setInterval(check, 60000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [every]);
  // 🪧 closed (or gone): the next reminder may take its turn
  useEffect(() => (open ? () => releasePopup('mood') : undefined), [open]);
  if (!open) return null;
  const log = (m: string) => {
    const d = new Date();
    add('mood', { id: Date.now(), date: today(), time: hhmm(d), mood: m, ...(note.trim() ? { notes: note.trim() } : {}), created: d.toISOString() });
    setNote(''); setOpen(false);
  };
  const later = () => { write(SNOOZE, String(Date.now() + 3600e3)); setOpen(false); };
  const notToday = () => { const d = new Date(); d.setHours(24, 0, 0, 0); write(SNOOZE, String(d.getTime())); setOpen(false); };
  return (
    <div className="mood-ask" role="dialog" aria-label="How are you feeling?">
      <div className="mood-ask-h"><b>😊 How are you feeling?</b><button type="button" className="x" aria-label="Later" onClick={later}>✕</button></div>
      <div className="mood-faces">
        {[...MOODS].reverse().map((m) => { const [ic, ...w] = m.split(' '); return (
          <button key={m} type="button" className="mood-face" onClick={() => log(m)} aria-label={`Log: ${w.join(' ')}`}><span aria-hidden="true">{ic}</span><small>{w.join(' ')}</small></button>
        ); })}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)" aria-label="Add a note" />
      <div className="mood-ask-act"><button type="button" className="fclear" onClick={later}>⏰ Later</button><button type="button" className="fclear" onClick={notToday}>🌙 Not today</button></div>
    </div>
  );
}
