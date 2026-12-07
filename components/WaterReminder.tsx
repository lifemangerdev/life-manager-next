'use client';
import { useEffect, useRef, useState } from 'react';
import { releasePopup, takePopup } from '@/lib/popupTurn';
import { WATER_GOAL, fmtWater } from '@/lib/config';
import { remindersQuiet } from '@/lib/dnd';
import { useStore } from '@/lib/store';
import { today } from '@/lib/util';
import { GLASS_ML, toMin, waterDue } from '@/lib/water';

/*
 * 💧 "Time for a glass of water": a pop-up on any page, so your daily water goal (Diet › Water) is met between waking up and
 * sleep, never from 45 minutes before a meal to an hour after it. ✅ logs 250 ml; ⏰ asks again in 15 minutes.
 * Wake and sleep times: today's schedule activities named Wake up / Sleep, else Settings › Reminders.
 */
const LAST = 'lifemgr-water-last';
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const minNow = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function WaterReminder() {
  const { S, list, add } = useStore();
  const on = S.prof?.waterRem !== 'off';
  const [open, setOpen] = useState(false);
  const snooze = useRef(0);
  const live = useRef<any>(null);
  // the day's wake / sleep (schedule first, then Settings) and meal times (schedule and today's logged meals)
  const sched = [...list('sch'), ...list('schi')];
  const timeOf = (re: RegExp) => sched.map((r: any) => (re.test(String(r.title || '')) ? toMin(r.from) : null)).find((m: any) => m !== null) ?? null;
  const wake = timeOf(/\bwake/i) ?? toMin(S.prof?.wakeAt || '07:00')!;
  const sleep = timeOf(/\b(sleep|bed ?time|go to bed)\b/i) ?? toMin(S.prof?.sleepAt || '23:00')!;
  const meals = [
    ...sched.filter((r: any) => /\b(breakfast|lunch|dinner|meal|brunch|snack)\b/i.test(String(r.title || ''))).map((r: any) => toMin(r.from)),
    ...list('meal').filter((m: any) => m.date === today()).map((m: any) => toMin(m.time)),
  ].filter((m): m is number => m !== null);
  const drunk = list('water').filter((w: any) => w.date === today()).reduce((a: number, w: any) => a + (+w.ml || 0), 0);
  const goal = +S.waterGoal || WATER_GOAL;
  live.current = { wake, sleep, meals, drunk, goal, prof: S.prof, run: S.ttRun };
  useEffect(() => {
    if (!on) return;
    const check = () => {
      const d = new Date(), now = minNow(d), L = live.current;
      if (Date.now() < snooze.current || remindersQuiet(L.prof, L.run)) return;
      let last: number | null = null;
      try { const v = JSON.parse(localStorage.getItem(LAST) || 'null'); if (v?.day === today()) last = v.m; } catch {}
      const r = waterDue({ now, wake: L.wake, sleep: L.sleep, goal: L.goal, drunk: L.drunk, last, meals: L.meals });
      if (!r.due || !takePopup('water')) return;
      try { localStorage.setItem(LAST, JSON.stringify({ day: today(), m: now })); } catch {}
      setOpen(true);
      if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification('💧 Time for a glass of water', { body: `${GLASS_ML} ml · ${fmtWater(L.drunk)} of ${fmtWater(L.goal)} today` }); } catch {}
      }
    };
    const first = setTimeout(check, 30000);
    const t = setInterval(check, 60000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [on]);
  // 🪧 closed (or gone): the next reminder may take its turn
  useEffect(() => (open ? () => releasePopup('water') : undefined), [open]);
  if (!open) return null;
  const drank = () => {
    const d = new Date();
    add('water', { id: Date.now(), date: today(), time: hhmm(d), ml: GLASS_ML, created: d.toISOString() });
    try { localStorage.setItem(LAST, JSON.stringify({ day: today(), m: minNow(d) })); } catch {}
    setOpen(false);
  };
  const later = () => { snooze.current = Date.now() + 15 * 60e3; setOpen(false); };
  const left = Math.max(0, Math.ceil((goal - drunk) / GLASS_ML));
  return (
    <div className="mood-ask water-ask" role="dialog" aria-label="Time for a glass of water">
      <div className="mood-ask-h"><b>💧 Time for a glass of water</b><button type="button" className="x" aria-label="Remind me in 15 minutes" onClick={later}>✕</button></div>
      <p style={{ margin: '4px 0 6px' }}>Drink <b>{GLASS_ML} ml</b> now. {fmtWater(drunk)} of {fmtWater(goal)} today · {left} glass{left === 1 ? '' : 'es'} to go.</p>
      <div className="water-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (drunk / goal) * 100)}%` }} /></div>
      <div className="mood-ask-act"><button type="button" className="btn" onClick={drank}>✅ Drank {GLASS_ML} ml</button><button type="button" className="fclear" onClick={later}>⏰ In 15 min</button></div>
    </div>
  );
}
