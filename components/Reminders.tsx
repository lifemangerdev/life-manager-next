'use client';
import { useContext, useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { fmtTime, ld } from '@/lib/util';
import { NavCtx } from './pages/home';
import { habArchived, occursOn } from './pages/planner';
import { stopTimer } from './pages/timer';

const LEAD = 2; // minutes before the start time, unless Settings › Reminders says otherwise
const FIRED_KEY = 'lifemgr-reminded';
const RUN_KEY = 'ttRun'; // the running timer (Time Tracker)

// `up`: the timer's planned duration is over (rather than something starting soon)
// `tt`: a time entry (added with a start and a duration) whose duration is over, rather than the running timer
type Pop = { key: string; name: string; from: string; to?: string; tab: string; sub: string; up?: boolean; tt?: number };
const toM = (hhmm: string) => { const [h, m] = String(hhmm || '').split(':').map(Number); return Number.isNaN(h) ? -1 : h * 60 + (m || 0); };
const hhmmOf = (mins: number) => `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

/* ---------- Sound ---------- */

let ctx: AudioContext | null = null;
const audio = () => {
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
};

/**
 * The alarm: a 1.2 s clip of two rising "pop" blips, looped by the audio engine itself (not a timer),
 * so it keeps sounding at full volume — even in a background tab — until stopRing().
 */
let ring: AudioBufferSourceNode | null = null;
function startRing() {
  const a = audio();
  if (!a || ring) return;
  const sr = a.sampleRate, buf = a.createBuffer(1, Math.round(sr * 1.2), sr), d = buf.getChannelData(0);
  [0, 0.18].forEach((start) => {
    let phase = 0;
    for (let i = 0; i < sr * 0.14; i++) {
      const t = i / sr;
      const f = 520 * Math.pow(1100 / 520, Math.min(1, t / 0.08)); // rising pitch
      phase += (2 * Math.PI * f) / sr;
      const env = t < 0.01 ? t / 0.01 : Math.exp(-(t - 0.01) * 30); // quick attack, fast decay
      d[Math.round((start + t) * sr)] += 0.4 * env * Math.sin(phase);
    }
  });
  ring = a.createBufferSource();
  ring.buffer = buf;
  ring.loop = true;
  ring.connect(a.destination);
  ring.start();
  a.resume().catch(() => {});
}
function stopRing() {
  try { ring?.stop(); } catch {}
  ring = null;
}

/* ---------- Already-reminded keys (per day, so a reload doesn't repeat a reminder) ---------- */

const readFired = (day: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(FIRED_KEY) || '{}');
    return v.day === day && Array.isArray(v.keys) ? v.keys : [];
  } catch {
    return [];
  }
};
const saveFired = (day: string, keys: string[]) => {
  try { localStorage.setItem(FIRED_KEY, JSON.stringify({ day, keys })); } catch {}
};

/**
 * Pops up (with an alarm that loops until the pop-up is clicked) a few minutes (Settings › Reminders, 2 by default) before a
 * Current or Ideal Schedule activity, a habit or a task due today starts, and when the running timer's planned duration is over.
 * Things sharing a name and start time (e.g. a habit linked to an activity) remind once.
 */
export function Reminders() {
  const { S, list, add, setKey, patch } = useStore();
  const nav = useContext(NavCtx);
  const [pops, setPops] = useState<Pop[]>([]);
  const listRef = useRef(list);
  listRef.current = list;
  const on = (S.prof || {}).reminders !== 'off';
  const rawLead = (S.prof || {}).remLead;
  const lead = rawLead === undefined || rawLead === '' || Number.isNaN(+rawLead) ? LEAD : Math.max(0, Math.min(120, Math.round(+rawLead)));
  const runRef = useRef<any>(null);
  runRef.current = S[RUN_KEY];

  // browsers only allow sound after the page has been interacted with: any click / key press (re)starts the audio engine,
  // so an alarm that started silently becomes audible — clicking elsewhere on the page never stops it
  useEffect(() => {
    const unlock = () => { audio()?.resume().catch(() => {}); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);

  useEffect(() => {
    // the timer's "time's up" rings even with reminders off (it's an alarm you set yourself)
    const check = () => {
      const now = new Date(), day = ld(now), nowM = now.getHours() * 60 + now.getMinutes();
      const due = new Map<string, Pop>();
      const soon = (from: string, name: string, to: string | undefined, tab: string, sub: string) => {
        const [h, m] = String(from).split(':').map(Number);
        const until = h * 60 + m - nowM;
        if (!on || until < 0 || until > lead) return;
        const key = `${from}|${String(name).trim().toLowerCase()}`;
        if (!due.has(key)) due.set(key, { key, name, from, to, tab, sub });
      };
      ([['sch', 'title', 'sched', 'week'], ['schi', 'title', 'sched', 'ideal'], ['hab', 'name', 'habits', 'x']] as const).forEach(([k, nf, tab, sub]) =>
        listRef.current(k).forEach((x: any) => {
          if (!x.from || !x[nf] || !occursOn(x, day)) return;
          if (k === 'hab' && habArchived(x, listRef.current('hab'))) return; // paused
          soon(x.from, x[nf], x.to, tab, sub);
        })
      );
      // tasks due today that aren't done, at their start time (else their due time)
      listRef.current('todo').forEach((x: any) => {
        const at = x.from || x.dueT;
        if (x.due === day && at && x.text && x.status !== 'Completed') soon(at, x.text, x.from ? x.to : undefined, 'todo', 'x');
      });
      // a time entry added before it ended (start + duration, or start – end, today) whose time is now up
      listRef.current('tt').forEach((x: any) => {
        if (x.date !== day || !x.start) return;
        const s = toM(x.start), dur = +x.mins || (x.end ? (toM(x.end) - s + 1440) % 1440 : 0), endM = s + dur;
        if (s < 0 || !dur || endM >= 1440) return;
        const c = x.created ? new Date(x.created) : null;
        const addedM = c && ld(c) === day ? c.getHours() * 60 + c.getMinutes() : -1;
        if (addedM < 0 || addedM >= endM) return; // logged afterwards: nothing to ring for
        if (nowM >= endM && nowM - endM <= 5) {
          const key = `ttend|${x.id}|${endM}`;
          due.set(key, { key, name: x.task || 'Time entry', from: '', tab: 'timer', sub: 'x', up: true, tt: x.id });
        }
      });
      // the running timer's planned duration is over
      const run = runRef.current;
      if (run && +run.plan > 0 && now.getTime() - new Date(run.start).getTime() >= +run.plan * 60000) {
        // keyed by the planned length too, so extending it rings again when the extra time is up
        const key = `up|${run.start}|${run.plan}`;
        due.set(key, { key, name: run.task || 'Timer', from: '', tab: 'timer', sub: 'x', up: true });
      }
      const fired = readFired(day);
      const fresh = [...due.values()].filter((p) => !fired.includes(p.key));
      if (!fresh.length) return;
      saveFired(day, [...fired, ...fresh.map((p) => p.key)]);
      fresh.forEach((p) => {
        try {
          if ('Notification' in window && Notification.permission === 'granted')
            new Notification(p.up ? `⏱️ Time's up: ${p.name}` : `⏰ ${p.name}`, { body: p.up ? 'The time you planned for it is over.' : `Starts at ${fmtTime(p.from)}${p.to ? ' ~ ' + fmtTime(p.to) : ''}`, tag: p.key });
        } catch {}
      });
      setPops((cur) => [...cur, ...fresh]);
    };
    check();
    const i = setInterval(check, 15000);
    return () => clearInterval(i);
  }, [on, lead]);

  // the alarm sounds while any reminder is open, until its pop-up is clicked
  const ringing = pops.length > 0;
  useEffect(() => {
    if (!ringing) return;
    startRing();
    return stopRing;
  }, [ringing]);

  if (!pops.length) return null;
  const close = (key: string) => setPops((cur) => cur.filter((x) => x.key !== key));
  // time's up: stop (and save) it, stop it and start another, or give it more time
  const run = S[RUN_KEY];
  const live = (p: Pop) => !p.tt && !!run && p.key.startsWith(`up|${run.start}|`);
  const entry = (p: Pop) => (p.tt ? list('tt').find((x: any) => x.id === p.tt) : null);
  // a time entry ends where it was planned to (its duration is already logged); extending moves its end and rings again then
  const stopIt = (p: Pop) => { if (live(p)) stopTimer(run, add, setKey); close(p.key); };
  const another = (p: Pop) => { if (live(p)) stopTimer(run, add, setKey); close(p.key); nav('timer', 'x'); };
  const extend = (p: Pop, mins: number) => {
    const x = entry(p);
    if (x) {
      const s = toM(x.start), dur = (+x.mins || (x.end ? (toM(x.end) - s + 1440) % 1440 : 0)) + mins;
      patch('tt', x.id, { mins: dur, end: hhmmOf(s + dur), edited: new Date().toISOString() });
    } else if (live(p)) setKey(RUN_KEY, { ...run, plan: +run.plan + mins });
    close(p.key);
  };
  return (
    <div className="rmd" role="status" aria-live="polite">
      {pops.map((p) => p.up ? (
        // time's up: it keeps ringing until one of the choices is made (✕ just dismisses and keeps the timer running)
        <div key={p.key} className="rmd-card up" role="alertdialog" aria-label={`Time's up: ${p.name}`}>
          <div className="rmd-ic">⏱️</div>
          <div className="rmd-tx">
            <small>Time's up</small>
            <b>{p.name}</b>
            <span className="mu">The time you planned for it is over</span>
            <span className="rmd-choices">
              <button type="button" className="btn" onClick={() => stopIt(p)}>⏹ Stop</button>
              <button type="button" className="fclear" onClick={() => another(p)}>▶ Start a different one</button>
              <span className="rmd-ext">⏱️ Extend {[5, 10, 15].map((m) => <button key={m} type="button" className="fclear" onClick={() => extend(p, m)}>+{m}m</button>)}</span>
            </span>
          </div>
          <div className="rmd-act">
            <button type="button" className="x" aria-label="Dismiss (keep the timer running)" title="Dismiss (keep the timer running)" onClick={() => close(p.key)}>✕</button>
          </div>
        </div>
      ) : (
        // clicking anywhere on the pop-up dismisses it (and stops the alarm once none are left)
        <div key={p.key} className="rmd-card" role="button" tabIndex={0} title="Click to dismiss" onClick={() => close(p.key)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && close(p.key)}>
          <div className="rmd-ic">{p.up ? '⏱️' : '⏰'}</div>
          <div className="rmd-tx">
            <small>{p.up ? "Time's up" : lead ? `Starting in ${lead} minute${lead === 1 ? '' : 's'}` : 'Starting now'}</small>
            <b>{p.name}</b>
            <span className="mu">{p.up ? 'The time you planned for it is over' : `${fmtTime(p.from)}${p.to ? ' ~ ' + fmtTime(p.to) : ''}`}</span>
          </div>
          <div className="rmd-act">
            <button type="button" className="lk" onClick={(e) => { e.stopPropagation(); nav(p.tab, p.sub); close(p.key); }}>Open</button>
            <button type="button" className="x" aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); close(p.key); }}>✕</button>
          </div>
        </div>
      ))}
    </div>
  );
}
