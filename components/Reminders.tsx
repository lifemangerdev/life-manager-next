'use client';
import { useContext, useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { fmtTime, ld } from '@/lib/util';
import { NavCtx } from './pages/home';
import { habArchived, occursOn } from './pages/planner';

const LEAD = 2; // minutes before the start time
const FIRED_KEY = 'lifemgr-reminded';

type Pop = { key: string; name: string; from: string; to?: string; tab: string; sub: string };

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
 * Pops up (with an alarm that loops until the pop-up is clicked) 2 minutes before a Current Schedule activity or habit starts, on the days it's due.
 * A habit linked to an activity shares its name and time, so it reminds once.
 */
export function Reminders() {
  const { S, list } = useStore();
  const nav = useContext(NavCtx);
  const [pops, setPops] = useState<Pop[]>([]);
  const listRef = useRef(list);
  listRef.current = list;
  const on = (S.prof || {}).reminders !== 'off';

  // browsers only allow sound after the page has been interacted with: any click / key press (re)starts the audio engine,
  // so an alarm that started silently becomes audible — clicking elsewhere on the page never stops it
  useEffect(() => {
    const unlock = () => { audio()?.resume().catch(() => {}); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);

  useEffect(() => {
    if (!on) return;
    const check = () => {
      const now = new Date(), day = ld(now), nowM = now.getHours() * 60 + now.getMinutes();
      const due = new Map<string, Pop>();
      ([['sch', 'title', 'sched', 'week'], ['hab', 'name', 'habits', 'x']] as const).forEach(([k, nf, tab, sub]) =>
        listRef.current(k).forEach((x: any) => {
          if (!x.from || !x[nf] || !occursOn(x, day)) return;
          if (k === 'hab' && habArchived(x, listRef.current('hab'))) return; // paused
          const [h, m] = String(x.from).split(':').map(Number);
          const until = h * 60 + m - nowM;
          if (until < 0 || until > LEAD) return;
          const key = `${x.from}|${String(x[nf]).trim().toLowerCase()}`;
          if (!due.has(key)) due.set(key, { key, name: x[nf], from: x.from, to: x.to, tab, sub });
        })
      );
      const fired = readFired(day);
      const fresh = [...due.values()].filter((p) => !fired.includes(p.key));
      if (!fresh.length) return;
      saveFired(day, [...fired, ...fresh.map((p) => p.key)]);
      fresh.forEach((p) => {
        try {
          if ('Notification' in window && Notification.permission === 'granted')
            new Notification(`⏰ ${p.name}`, { body: `Starts at ${fmtTime(p.from)}${p.to ? ' ~ ' + fmtTime(p.to) : ''}`, tag: p.key });
        } catch {}
      });
      setPops((cur) => [...cur, ...fresh]);
    };
    check();
    const i = setInterval(check, 15000);
    return () => clearInterval(i);
  }, [on]);

  // the alarm sounds while any reminder is open, until its pop-up is clicked
  const ringing = pops.length > 0;
  useEffect(() => {
    if (!ringing) return;
    startRing();
    return stopRing;
  }, [ringing]);

  if (!pops.length) return null;
  const close = (key: string) => setPops((cur) => cur.filter((x) => x.key !== key));
  return (
    <div className="rmd" role="status" aria-live="polite">
      {pops.map((p) => (
        // clicking anywhere on the pop-up dismisses it (and stops the alarm once none are left)
        <div key={p.key} className="rmd-card" role="button" tabIndex={0} title="Click to dismiss" onClick={() => close(p.key)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && close(p.key)}>
          <div className="rmd-ic">⏰</div>
          <div className="rmd-tx">
            <small>Starting in {LEAD} minutes</small>
            <b>{p.name}</b>
            <span className="mu">{fmtTime(p.from)}{p.to ? ' ~ ' + fmtTime(p.to) : ''}</span>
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
