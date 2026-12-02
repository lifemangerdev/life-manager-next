'use client';
import { isSchRun, isSchSubRun, schPlanMins } from '@/lib/timerCore';
import { holdMic } from '@/lib/speech';
import { breathSession } from '@/lib/breath';
import { dndOn } from '@/lib/dnd';
import { useContext, useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { fmtTime, ld } from '@/lib/util';
import { NavCtx } from '@/lib/navigation';
import { activeSched, eventOccursOn, habArchived, habDueOn, occursOn, remOn } from './pages/planner';
import { onDay, skippedOn } from '@/lib/schedDay';
import { ALARM_SOUND_NAMES, C, rowScope } from '@/lib/config';
import { schLink, startTimerFor, startTimerForHabit, startTimerForTodo, stopTimer } from './pages/timer';
import { firstName, setCloudVoice, speak, spokenFor, stopSpeaking, unlockSpeech, withName, setVoicePrefs } from '@/lib/speak';

const LEAD = 2; // minutes before the start time, unless Settings › Reminders says otherwise
const FIRED_KEY = 'lifemgr-reminded';
const RUN_KEY = 'ttRun'; // the running timer (Time Tracker)

// `up`: the timer's planned duration is over (rather than something starting soon)
// `tt`: a time entry (added with a start and a duration) whose duration is over, rather than the running timer
type Pop = { key: string; name: string; from: string; to?: string; tab: string; sub: string; up?: boolean; tt?: number; sound?: string; work?: boolean; src?: [string, any] }; // work: rings with the 💼 work sound; src: [list, row] it's for, to time it
// an activity's "Reminder sound" (its label) → the sound's id
const soundId = (label?: string) => ALARM_SOUND_NAMES.find(([, l]) => l === label)?.[0];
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

/* ---------- Alarm sounds (Settings › Reminders): made by the browser, no files ---------- */

type Tone = { at: number; dur: number; f: number | ((t: number) => number); wave?: 'sine' | 'square' | 'saw' | 'tri'; amp?: number; decay?: number };
/** One looping clip of `len` seconds built from tones (each: start, length, pitch, wave, loudness, how fast it fades). */
const clip = (a: AudioContext, len: number, tones: Tone[]) => {
  const sr = a.sampleRate, buf = a.createBuffer(1, Math.round(sr * len), sr), d = buf.getChannelData(0);
  tones.forEach(({ at, dur, f, wave = 'sine', amp = 0.5, decay = 0 }) => {
    let ph = 0;
    for (let i = 0; i < sr * dur; i++) {
      const t = i / sr, idx = Math.round((at + t) * sr);
      if (idx >= d.length) break;
      ph += (2 * Math.PI * (typeof f === 'function' ? f(t) : f)) / sr;
      const x = ph % (2 * Math.PI) / (2 * Math.PI);
      const v = wave === 'square' ? (x < 0.5 ? 1 : -1) : wave === 'saw' ? 2 * x - 1 : wave === 'tri' ? 1 - 4 * Math.abs(x - 0.5) : Math.sin(ph);
      const env = Math.min(1, t / 0.008, (dur - t) / 0.01) * (decay ? Math.exp(-t * decay) : 1);
      d[idx] += amp * env * v;
    }
  });
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i]));
  return buf;
};
const beeps = (n: number, gap: number, dur: number, f: number, wave: Tone['wave'], amp: number) => Array.from({ length: n }, (_, i) => ({ at: i * gap, dur, f, wave, amp }));

/** The alarm sounds: loud ones to wake you from deep sleep, and calm ones. */
export const SOUNDS: { id: string; label: string; loud: boolean; make: (a: AudioContext) => AudioBuffer }[] = [
  // loud: harsh, high and fast — square / saw waves at full strength
  { id: 'siren', label: '🚨 Siren (very loud)', loud: true, make: (a) => clip(a, 1.6, [{ at: 0, dur: 1.6, f: (t) => 650 + 650 * (0.5 - 0.5 * Math.cos((t / 1.6) * 2 * Math.PI)), wave: 'saw', amp: 0.95 }]) },
  { id: 'buzzer', label: '📢 Buzzer (very loud)', loud: true, make: (a) => clip(a, 1, [{ at: 0, dur: 0.42, f: 440, wave: 'square', amp: 0.9 }, { at: 0, dur: 0.42, f: 466, wave: 'square', amp: 0.5 }, { at: 0.5, dur: 0.42, f: 440, wave: 'square', amp: 0.9 }, { at: 0.5, dur: 0.42, f: 466, wave: 'square', amp: 0.5 }]) },
  { id: 'beeps', label: '⏰ Rapid beeps (loud)', loud: true, make: (a) => clip(a, 1.2, beeps(4, 0.12, 0.08, 2600, 'square', 0.9)) },
  { id: 'klaxon', label: '🔔 Fire bell (loud)', loud: true, make: (a) => clip(a, 0.5, Array.from({ length: 10 }, (_, i) => ({ at: i * 0.05, dur: 0.045, f: 1800 + (i % 2) * 400, wave: 'square' as const, amp: 0.85 }))) },
  // calm: soft sine tones that fade
  { id: 'pop', label: '🫧 Pop (default)', loud: false, make: (a) => clip(a, 1.2, [0, 0.18].map((at) => ({ at, dur: 0.14, f: (t: number) => 520 * Math.pow(1100 / 520, Math.min(1, t / 0.08)), amp: 0.4, decay: 30 }))) },
  { id: 'chime', label: '🎐 Chime (calm)', loud: false, make: (a) => clip(a, 2.4, [{ at: 0, dur: 1.6, f: 1046.5, amp: 0.35, decay: 2.5 }, { at: 0.35, dur: 1.6, f: 1318.5, amp: 0.3, decay: 2.5 }, { at: 0.7, dur: 1.6, f: 1568, amp: 0.28, decay: 2.5 }]) },
  { id: 'marimba', label: '🪵 Marimba (calm)', loud: false, make: (a) => clip(a, 1.8, [523.25, 659.25, 783.99, 659.25].map((f, i) => ({ at: i * 0.22, dur: 0.5, f, wave: 'tri' as const, amp: 0.4, decay: 9 }))) },
  { id: 'soft', label: '🌙 Soft pulse (calm)', loud: false, make: (a) => clip(a, 2.4, [{ at: 0, dur: 1.2, f: 392, amp: 0.25, decay: 1.6 }, { at: 0, dur: 1.2, f: 588, amp: 0.12, decay: 1.6 }]) },
];
const soundOf = (id?: string) => SOUNDS.find((x) => x.id === id) || SOUNDS.find((x) => x.id === 'pop')!;

/**
 * The alarm: the chosen sound, looped by the audio engine itself (not a timer), so it keeps sounding — even in a
 * background tab — until stopRing(). `vol` 0–100.
 */
let ring: AudioBufferSourceNode | null = null;
// its loudness, so it can be turned down while a reminder is read out (and back up after)
let ringGain: GainNode | null = null, ringVol = 1;
/** 🔇 the alarm silent while the voice speaks, so the words are clear; it comes back once they've been said. */
export function duckRing(on: boolean) {
  const a = ctx;
  if (!ringGain || !a) return;
  ringGain.gain.setTargetAtTime(on ? 0 : ringVol, a.currentTime, 0.08);
}
function startRing(id?: string, vol = 100) {
  const a = audio();
  if (!a || ring) return;
  const g = a.createGain();
  g.gain.value = Math.max(0, Math.min(1, vol / 100));
  ringGain = g; ringVol = g.gain.value;
  ring = a.createBufferSource();
  ring.buffer = soundOf(id).make(a);
  ring.loop = true;
  ring.connect(g).connect(a.destination);
  ring.start();
  a.resume().catch(() => {});
}
function stopRing() {
  try { ring?.stop(); } catch {}
  ring = null; ringGain = null;
}

/** ▶ Preview a sound for a few seconds (Settings). */
let previewTimer: ReturnType<typeof setTimeout> | undefined;
export function previewSound(id: string, vol = 100) {
  stopRing(); clearTimeout(previewTimer);
  audio()?.resume().catch(() => {});
  startRing(id, vol);
  previewTimer = setTimeout(stopRing, 3500);
}

/**
 * What rings: Settings' ⏱️ timer sound when a timer's time is up (when set), else an activity's own sound, else Settings' 💼 work
 * sound for a work one (when set) or the 👤 personal sound.
 */
export function ringSound(pops: { up?: boolean; sound?: string; work?: boolean }[], prof: any) {
  if (prof.alarmSoundTimer && pops.some((p) => p.up)) return prof.alarmSoundTimer;
  const first = pops.find((p) => p.sound) || pops[0];
  return first?.sound || (first?.work && prof.alarmSoundWork) || prof.alarmSound;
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

/* ---------- A reminder closed in one tab closes in the others (each tab keeps its own pop-ups) ---------- */

export const CLOSED_KEY = 'lifemgr-rem-closed';
const tellClosed = (key: string) => { try { localStorage.setItem(CLOSED_KEY, JSON.stringify({ key, at: Date.now() })); } catch {} };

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
  const prof = S.prof || {};
  const profRef = useRef<any>(prof);
  profRef.current = prof;
  const on = (S.prof || {}).reminders !== 'off';
  const quietNow = dndOn(prof);
  const rawLead = (S.prof || {}).remLead;
  const lead = rawLead === undefined || rawLead === '' || Number.isNaN(+rawLead) ? LEAD : Math.max(0, Math.min(120, Math.round(+rawLead)));
  const runRef = useRef<any>(null);
  runRef.current = S[RUN_KEY];

  // browsers only allow sound after the page has been interacted with: any click / key press (re)starts the audio engine,
  // so an alarm that started silently becomes audible — clicking elsewhere on the page never stops it
  // `armed`: sound is allowed (the page has been clicked since it loaded); until then a chip asks for one click
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const unlock = () => { const a = audio(); a?.resume().then(() => setArmed(a.state === 'running')).catch(() => {}); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);

  useEffect(() => {
    // the timer's "time's up" rings even with reminders off (it's an alarm you set yourself)
    const check = () => {
      const now = new Date(), day = ld(now), nowM = now.getHours() * 60 + now.getMinutes();
      // 🔕 do not disturb: reminders stay silent and any open one closes; the timer still rings
      const quiet = dndOn(profRef.current);
      if (quiet) setPops((cur) => (cur.some((p) => !p.up) ? cur.filter((p) => p.up) : cur));
      const due = new Map<string, Pop>();
      const soon = (from: string, name: string, to: string | undefined, tab: string, sub: string, sound?: string, work?: boolean, src?: [string, any]) => {
        const [h, m] = String(from).split(':').map(Number);
        const until = h * 60 + m - nowM;
        if (!on || quiet || until < 0 || until > lead) return;
        const key = `${from}|${String(name).trim().toLowerCase()}`;
        if (!due.has(key)) due.set(key, { key, name, from, to, tab, sub, sound, work, src });
      };
      // 📅 today's schedule (the ideal activities on today, at today's own times, without the ones removed for today), and habits
      // each one on or off in Settings › Reminders
      // 🗓️ the ideal schedule that's on (✨ early morning or 🦉 night owl, ⚙️ Schedule › Settings)
      ([['sch', 'title', 'sched', 'week'], [activeSched(profRef.current), 'title', 'sched', 'ideal'], ['hab', 'name', 'habits', 'x']] as ['sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'hab', string, string, string][]).filter(([k]) => remOn(profRef.current, k)).forEach(([k, nf, tab, sub]) =>
        listRef.current(k).filter((x: any) => !((k === 'schi' || k === 'scho' || k === 'scha' || k === 'schs' || k === 'schos') && skippedOn(x, day))).map((x: any) => (k === 'schi' || k === 'scho' || k === 'scha' || k === 'schs' || k === 'schos' ? onDay(x, day) : x)).forEach((x: any) => {
          if (!x.from || !x[nf] || !(k === 'hab' ? habDueOn(x, day, listRef.current('hab')) : occursOn(x, day))) return;
          if (k === 'hab' && habArchived(x, listRef.current('hab'))) return; // paused
          soon(x.from, x[nf], x.to, tab, sub, k === 'hab' ? profRef.current.alarmSoundHab || undefined : soundId(x.sound), rowScope(C[k], x) === 'work', [k, x]); // 🎯 habits: one sound for all (Settings)
        })
      );
      // tasks due today that aren't done, at their start time (else their due time)
      if (remOn(profRef.current, 'todo')) listRef.current('todo').forEach((x: any) => {
        const at = x.from || x.dueT;
        if (x.due === day && at && x.text && x.status !== 'Completed') soon(at, x.text, x.from ? x.dueT || x.to : undefined, 'todo', 'x', undefined, rowScope(C.todo, x) === 'work', ['todo', x]);
      });
      // 🏔️ goals (and to-dos kept as goals) on their target or start date, at their start time (else their deadline time):
      // the same ✅ To-dos & goals switch in Settings › Reminders
      if (remOn(profRef.current, 'todo')) listRef.current('goal').forEach((x: any) => {
        const at = x.from || (x.by === day ? x.byT : '');
        if ((x.by === day || x.start === day) && at && x.title && x.status !== 'Completed' && !x.arch) soon(at, x.title, x.from ? x.byT || x.to : undefined, 'goals', 'x', undefined, rowScope(C.goal, x) === 'work', ['goal', x]);
      });
      // 📅 calendar events today, at their time
      listRef.current('ev').forEach((x: any) => { if (eventOccursOn(x, day) && x.time && x.title) soon(x.time, x.title, x.end || undefined, 'cal', 'x', undefined, undefined, ['ev', x]); });
      // a time entry added before it ended (start + duration, or start – end, today) whose time is now up
      listRef.current('tt').forEach((x: any) => {
        if (x.date !== day || !x.start || isSchSubRun(x)) return; // ☑️ a schedule sub-activity: no time's up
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
      // the running timer's planned duration is over (not for a schedule activity's timer: no time's up from its duration)
      const run = runRef.current;
      if (run && !breathSession.on && !isSchRun(run) && +run.plan > 0 && now.getTime() - new Date(run.start).getTime() >= +run.plan * 60000) {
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
            // stays on screen until dismissed, and the system plays its own notification sound (even if the page's is blocked)
            new Notification(p.up ? `⏱️ Time's up: ${p.name}` : `⏰ ${p.name}`, { body: p.up ? 'The time you planned for it is over.' : `Starts at ${fmtTime(p.from)}${p.to ? ' ~ ' + fmtTime(p.to) : ''}`, tag: p.key, requireInteraction: true, silent: false } as NotificationOptions);
        } catch {}
      });
      setPops((cur) => [...cur, ...fresh]);
    };
    check();
    const i = setInterval(check, 15000);
    return () => clearInterval(i);
  }, [on, lead, quietNow]);

  // the alarm sounds while any reminder is open, until its pop-up is clicked
  const ringing = pops.length > 0, timeUp = pops.some((p) => p.up);
  // 🗣️ and is read out, again and again like the sound, until they're all dismissed (Settings › Reminders can turn it off)
  const said = withName(pops.map((p) => spokenFor(p, lead, fmtTime)).join(' '), firstName(S.me));
  // 🔊 Settings › Reminders › Speak through the page: spoken reminders reach a cast screen or Bluetooth speaker too
  useEffect(() => { setCloudVoice(prof.remCast === 'on' ? prof.gmapsKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY : ''); }, [prof.remCast, prof.gmapsKey]);
  // 🗣️ your voice, speed and pitch, for everything read out loud
  useEffect(() => { setVoicePrefs({ voice: prof.ttsVoice, rate: prof.ttsRate, pitch: prof.ttsPitch }); }, [prof.ttsVoice, prof.ttsRate, prof.ttsPitch]);
  const speaking = ringing && prof.remSpeak !== 'off';
  // 🗣️ the voice didn't work (no voice, blocked, a background tab): the sound rings instead
  const [voiceFailed, setVoiceFailed] = useState(false);
  useEffect(() => { if (!ringing) setVoiceFailed(false); }, [ringing]);
  useEffect(() => unlockSpeech(), []);
  useEffect(() => {
    if (!speaking) return;
    // the alarm (when it rings) goes silent while it speaks, and back on after
    const say = async () => { duckRing(true); let ok = false; try { ok = await speak(said); } finally { duckRing(false); } if (!ok) setVoiceFailed(true); };
    const first = setTimeout(say, 1200);
    const again = setInterval(say, 9000);
    return () => { clearTimeout(first); clearInterval(again); stopSpeaking(); duckRing(false); };
  }, [speaking, said]);
  // 🎙️ "Hey …" listening steps aside while it rings and speaks (a phone mutes other sounds while its mic listens)
  useEffect(() => { if (!ringing) return; holdMic(true); return () => holdMic(false); }, [ringing]);
  // 🔊 a reminder that's read out rings its sound only when the voice doesn't work; a timer's time's up always rings
  const sounding = ringing && (timeUp || !speaking || voiceFailed);
  useEffect(() => {
    if (!sounding) return;
    startRing(ringSound(pops, prof), prof.alarmVol ?? 100);
    return stopRing;
  }, [sounding, timeUp]); // eslint-disable-line react-hooks/exhaustive-deps

  // 🗂️ closed in another tab (the 'storage' event fires in every tab but the one that wrote it): closed here too
  useEffect(() => {
    const onStore = (e: StorageEvent) => {
      if (e.key !== CLOSED_KEY || !e.newValue) return;
      try { const { key } = JSON.parse(e.newValue); if (key) setPops((cur) => cur.filter((x) => x.key !== key)); } catch {}
    };
    window.addEventListener('storage', onStore);
    return () => window.removeEventListener('storage', onStore);
  }, []);
  // ⏱️ the timer stopped or given more time (here or in another tab): its old "time's up" goes
  const runNow = S[RUN_KEY];
  useEffect(() => {
    const keep = runNow ? `up|${runNow.start}|${runNow.plan}` : '';
    setPops((cur) => (cur.some((p) => p.up && !p.tt && p.key !== keep) ? cur.filter((p) => !(p.up && !p.tt && p.key !== keep)) : cur));
  }, [runNow?.start, runNow?.plan, !!runNow]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pops.length) return null;
  const close = (key: string) => { tellClosed(key); setPops((cur) => cur.filter((x) => x.key !== key)); };
  // time's up: stop (and save) it, stop it and start another, or give it more time
  const run = S[RUN_KEY];
  const live = (p: Pop) => !p.tt && !!run && p.key.startsWith(`up|${run.start}|`);
  const entry = (p: Pop) => (p.tt ? list('tt').find((x: any) => x.id === p.tt) : null);
  // ▶ the timer on what the reminder is for: a habit or task as itself, a schedule activity linked to its row, anything else by name
  const startFor = (p: Pop) => {
    const [k, x] = p.src || ['', null];
    if (k === 'hab' && x) return startTimerForHabit(x, run, add, setKey);
    if (k === 'todo' && x) return startTimerForTodo(x, run, add, setKey);
    if ((k === 'sch' || k === 'schi' || k === 'scho' || k === 'scha' || k === 'schs' || k === 'schos') && x) return startTimerFor(p.name, x.cat || 'Other', schLink(k, x), run, add, setKey, schPlanMins(x));
    startTimerFor(p.name, x?.cat || 'Other', '', run, add, setKey);
  };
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
            {!armed ? <small style={{ color: 'var(--rd)' }}>🔇 Sound blocked by the browser — click anywhere on the page to hear it</small> : null}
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
            {!armed ? <small style={{ color: 'var(--rd)' }}>🔇 Sound blocked by the browser — click anywhere on the page to hear it</small> : null}
            <small>{p.up ? "Time's up" : lead ? `Starting in ${lead} minute${lead === 1 ? '' : 's'}` : 'Starting now'}</small>
            <b>{p.name}</b>
            <span className="mu">{p.up ? 'The time you planned for it is over' : `${fmtTime(p.from)}${p.to ? ' ~ ' + fmtTime(p.to) : ''}`}</span>
          </div>
          <div className="rmd-act">
            {/* ▶ start timing it straight away (a running timer is saved first); the pop-up, alarm and voice stop */}
            <button type="button" className="btn rmd-start" onClick={(e) => { e.stopPropagation(); startFor(p); close(p.key); }}>▶ Start timer</button>
            <button type="button" className="x" aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); close(p.key); }}>✕</button>
          </div>
        </div>
      ))}
    </div>
  );
}
