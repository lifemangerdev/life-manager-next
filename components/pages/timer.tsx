'use client';
import { activities, actLists, delegationLabel, norm, timerDelegatable, validActivityColor } from '@/lib/activityList';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useActivityFill } from '../activityFill';
import { createPortal } from 'react-dom';
import { PROD_CATS_KEY, prodCatNames, prodLabel } from '@/lib/categories';
import { useStore } from '@/lib/store';
import { onDay } from '@/lib/schedDay';
import { daysAgo, fmtDate, fmtTime, ld, today, weekPos } from '@/lib/util';
import { Card, ChartModeToggle, Empty, Pie, Popup, Stat, Stats, Tabbed, useChartMode, useScopedList } from '../ui';
import { Chips, Crud, Hint, PickField, SearchPick, setFieldValue, workPickOptions } from '../Crud';
import { MeditationDndNudge } from '../MeditationDnd';
import { chime } from '@/lib/countdown';
import { isSilentMedRun } from '@/lib/medDnd';
import { BELL, breathAt, BREATH, breathSession, medLeft, MedStep, OM, roundSecs, SILENT } from '@/lib/breath';
import { useUsage } from '@/lib/usage';
import { MacAppUsage } from '../MacAppUsage';
import { MobileAppUsage } from '../MobileAppUsage';
import { C, jobLabel, wcatIcon, wcatValues } from '@/lib/config';
import { useScope } from '@/lib/scope';
import { activeHabits, isNoHabit } from './planner';
import { withIcon } from '@/lib/chartIcons';
import { isSleepEntry } from '@/lib/sleep';

import { entryFor, between, RUN_KEY, fmtDur, minsOf, startTimerForTodo, habLink, startTimerForHabit, startTimerFor, crsLink, startTimerForCourse, schLink, schSubLink, schPlanMins, stopTimer } from '@/lib/timerCore';
export { entryFor, between, RUN_KEY, fmtDur, minsOf, startTimerForTodo, habLink, startTimerForHabit, startTimerFor, crsLink, startTimerForCourse, schLink, schSubLink, stopTimer } from '@/lib/timerCore';
/** What a timer can be linked to: Todo tasks (open ones unless `all`), active habits, courses (not completed unless `all`)
 * and schedule activities (current and ideal), as { id, text, cat }. */
const hhmm = (d: Date) => d.toTimeString().slice(0, 5);
const linkables = (list: (k: string) => any[], all = false): { id: string; text: string; cat: string; wcat?: string; hab?: boolean; crs?: boolean; sch?: 'sch' | 'schi'; of?: string; act?: string }[] => [
  ...list('todo').filter((t: any) => all || t.status !== 'Completed').map((t: any) => ({ id: String(t.id), text: t.text, cat: t.cat, wcat: t.wcat })),
  ...activeHabits(list('hab')).filter((h: any) => !isNoHabit(h)).map((h: any) => ({ id: habLink(h), text: h.name, cat: h.cat, wcat: h.wcat, hab: true })),
  ...list('crs').filter((c: any) => all || c.status !== 'Completed').map((c: any) => ({ id: crsLink(c), text: c.title, cat: 'Study', crs: true })),
  ...(['sch', 'schi'] as const).flatMap((k) => list(k).map((r: any) => ({ id: schLink(k, r), text: r.title, cat: r.cat || 'Other', wcat: r.wcat, sch: k }))),
  // ↳ their sub-activities (☑️ Sub): "Gym › Warm up", timed against the activity (`act`) as its ▶ does, in its category
  ...(['sch', 'schi'] as const).flatMap((k) => list(k).flatMap((r: any) => (Array.isArray(r.sub) ? r.sub : [])
    .filter((x: any) => x && typeof x.t === 'string' && x.t.trim())
    .map((x: any) => ({ id: schSubLink(k, r, x.t), text: `${r.title || 'Untitled'} › ${x.t.trim()}`, cat: r.cat || 'Other', wcat: r.wcat, sch: k, of: r.title || 'Untitled', act: schLink(k, r) })))),
];

const LINK_KIND = (x: { hab?: boolean; crs?: boolean; sch?: 'sch' | 'schi'; of?: string }) => (x.hab ? '🎯 Habit' : x.crs ? '🎓 Course' : x.of ? `↳ ${x.sch === 'schi' ? '✨ Ideal' : '🗓️ Current'} sub-activity` : x.sch === 'sch' ? '🗓️ Current schedule' : x.sch === 'schi' ? '✨ Ideal schedule' : '✅ Todo task');

/**
 * "What are you working on?" with suggestions as you type: your tasks, habits, courses and schedule activities (picking
 * one links the timer to it, in 🔗 Link), then what you've tracked before (most recent first).
 */
function TaskSuggest({ list }: { list: (k: string) => any[] }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const needle = q.trim().toLowerCase();
  const links = linkables(list).filter((x) => String(x.text || '').trim());
  const seen = new Set(links.map((x) => String(x.text).trim().toLowerCase()));
  const past = [...new Set(pastEntries(list).map((r: any) => String(r.task || '').trim()).filter(Boolean))].filter((t) => !seen.has(t.toLowerCase()));
  const items = [
    ...links.map((x) => ({ key: x.id, text: String(x.text).trim(), hint: LINK_KIND(x), id: x.id })),
    ...past.map((t) => ({ key: 'p:' + t, text: t, hint: '⏱️ Tracked before', id: '' })),
  ].filter((x) => !needle || x.text.toLowerCase().includes(needle)).slice(0, 50);
  const pick = (x: (typeof items)[number]) => {
    const input = box.current, form = input?.form;
    if (!input || !form) return;
    setFieldValue(input, x.text);
    setQ(x.text);
    // a task / habit / course / activity: link it (which also fills its category)
    const sel = form.elements.namedItem('todoId');
    if (x.id && sel instanceof HTMLSelectElement) { sel.value = x.id; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    setOpen(false); setHi(0);
  };
  return (
    <span className="sug">
      <input
        ref={box} name="task" placeholder="e.g. Write report" autoComplete="off" value={q} role="combobox" aria-expanded={open && items.length > 0}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setHi((h) => Math.max(0, Math.min(items.length - 1, h + (e.key === 'ArrowDown' ? 1 : -1)))); }
          else if (e.key === 'Enter' && open && needle && items[hi]) { e.preventDefault(); pick(items[hi]); }
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && items.length ? (
        <ul className="sug-list" role="listbox">
          {items.map((x, i) => (
            <li key={x.key} role="option" aria-selected={i === hi} className={i === hi ? 'on' : ''} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); pick(x); }}>
              <span>{x.text}</span><small className="mu">{x.hint}</small>
            </li>
          ))}
        </ul>
      ) : null}
    </span>
  );
}

/** Your time entries, newest first (for suggestions and for filling in what an activity was filed under before). */
const pastEntries = (list: (k: string) => any[]) => list('tt').slice().sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.created || '').localeCompare(String(a.created || '')));

/**
 * Keeps an entry / the timer's form in step: picking a task or habit fills the activity and category; typing an
 * activity links its task or habit, and fills the category and subcategory from it, or else from the last time
 * entry with that name.
 */
const syncTodoFields = (form: HTMLFormElement, name: string, todos: any[], past: any[] = []) => {
  const taskInput = form.elements.namedItem('task');
  const todoSelect = form.elements.namedItem('todoId');
  const categorySelect = form.elements.namedItem('cat');
  // the subcategory box only shows once the category is Work, so it's set just after
  const setWork = (v: string) => setTimeout(() => {
    const work = form.elements.namedItem('work');
    if (work instanceof HTMLInputElement) setFieldValue(work, v);
    else setSelect(work, v);
  }, 60);
  const lastOf = (task: string) => past.find((r) => String(r.task || '').trim().toLowerCase() === task.trim().toLowerCase());
  const setSelect = (el: Element | RadioNodeList | null, value: string) => {
    if (!(el instanceof HTMLSelectElement) || el.value === value) return;
    el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  if (name === 'todoId' && todoSelect instanceof HTMLSelectElement) {
    const selected = todos.find((todo) => String(todo.id) === todoSelect.value);
    if (selected) {
      if (taskInput instanceof HTMLInputElement && taskInput.value !== selected.text) setFieldValue(taskInput, selected.text || '');
      setSelect(categorySelect, selected.cat || 'Other');
      if (selected.wcat) setSelect(form.elements.namedItem('wcat'), selected.wcat);
    }
  } else if (name === 'task' && taskInput instanceof HTMLInputElement && todoSelect instanceof HTMLSelectElement) {
    const matches = todos.filter((todo) => String(todo.text || '').trim().toLowerCase() === taskInput.value.trim().toLowerCase());
    const last = taskInput.value.trim() ? lastOf(taskInput.value) : undefined;
    if (matches.length === 1) {
      setSelect(todoSelect, String(matches[0].id));
      setSelect(categorySelect, matches[0].cat || last?.cat || 'Other');
      if (last?.work) setWork(last.work);
    } else {
      if (todoSelect.value) setSelect(todoSelect, '');
      if (last) { if (last.cat) setSelect(categorySelect, last.cat); if (last.work) setWork(last.work); if (last.wcat) setSelect(form.elements.namedItem('wcat'), last.wcat); }
    }
  }
};

/* ---------- Time spent at a place or with a person (Time Tracker entries' Place / With fields) ---------- */

const sameName = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
export const timeAtPlace = (list: (k: string) => any[], id: any) => list('tt').filter((r: any) => r.plc && String(r.plc) === String(id));
export const timeWith = (list: (k: string) => any[], name: string) => list('tt').filter((r: any) => [].concat(r.with || []).some((w) => sameName(w, name)));
export const totalMins = (rows: any[]) => rows.reduce((a: number, r: any) => a + minsOf(r), 0);

/** Total, visits / sessions, by category and every entry, newest first. */
export function TimeSpent({ rows, empty }: { rows: any[]; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const total = totalMins(rows);
  const days = new Set(rows.map((r: any) => r.date)).size;
  const by: Record<string, number> = {};
  rows.forEach((r: any) => { const c = r.cat || 'Other'; by[c] = (by[c] || 0) + minsOf(r); });
  const sorted = rows.slice().sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)) || String(b.start || '').localeCompare(String(a.start || '')));
  return (
    <>
      <Stats>
        <Stat l="⏱️ Total time" v={fmtDur(total)} />
        <Stat l="📅 Days" v={days} s={`${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}`} />
        <Stat l="🏷️ Mostly" v={Object.entries(by).sort((a, b) => b[1] - a[1])[0][0]} />
      </Stats>
      <div className="tw">
        <table>
          <thead><tr><th>Date</th><th>What</th><th>Time</th><th style={{ textAlign: 'right' }}>Duration</th></tr></thead>
          <tbody>
            {sorted.map((r: any) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.date)}</td>
                <td>{r.task || '—'} <span className="mu">· {r.cat || 'Other'}</span></td>
                <td className="mu" style={{ whiteSpace: 'nowrap' }}>{r.start ? `${fmtTime(r.start)}${r.end ? ' – ' + fmtTime(r.end) : ''}` : '—'}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 600 }}>{fmtDur(minsOf(r))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * ⛶ Focus: the whole screen, with just the task's name and the clock. The page itself goes full screen rather than this view, so
 * the time's-up pop-up still shows over it. The screen stays awake where the browser allows.
 */
function useFocusScreen(onClose: () => void) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeBtn.current?.focus();
    let lock: any = null, gone = false;
    const awake = () => { (navigator as any).wakeLock?.request('screen').then((l: any) => { if (gone) l.release().catch(() => {}); else lock = l; }).catch(() => {}); };
    awake();
    // the browser lets the screen sleep again whenever the tab is hidden
    const back = () => { if (document.visibilityState === 'visible') awake(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const left = () => { if (!document.fullscreenElement) onClose(); };
    document.addEventListener('visibilitychange', back);
    document.addEventListener('keydown', key);
    document.addEventListener('fullscreenchange', left);
    return () => {
      gone = true;
      lock?.release().catch(() => {});
      document.removeEventListener('visibilitychange', back);
      document.removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', left);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return closeBtn;
}

function FocusView({ task, clock, onClose }: { task: string; clock: string; onClose: () => void }) {
  const closeBtn = useFocusScreen(onClose);
  return createPortal(
    <div className="tt-focus" role="dialog" aria-modal="true" aria-label={`Focus: ${task}`}>
      <button ref={closeBtn} type="button" className="tt-focus-x" aria-label="Leave focus view" title="Leave focus view (Esc)" onClick={onClose}>✕</button>
      <div className="tt-focus-name">{task}</div>
      <div className="tt-focus-clock" aria-live="off">{clock}</div>
    </div>,
    document.body
  );
}

/**
 * 🧘 Breath meditation (recorded breaths for Inhale and Exhale, silence for Hold, no voice or music) and 🕉️ Om meditation (a recorded chant). Sounds are queued on the
 * audio clock, so they stay on time even if the browser slows this tab down. With a timer running to a planned length, the
 * session ends when it does: the breaths fade and a Tibetan bell rings.
 */
type MedKind = 'breath' | 'om' | 'silent';
const MEDS: Record<MedKind, { steps: MedStep[]; title: string; ic: string; tip: string }> = {
  breath: { steps: BREATH, title: 'Breath meditation', ic: '🧘', tip: 'Inhale 4 seconds, hold 6, exhale 8' },
  om: { steps: OM, title: 'Om meditation', ic: '🕉️', tip: 'A recorded Om chant, again and again' },
  silent: { steps: SILENT, title: 'Silent meditation', ic: '🤫', tip: 'No sound until the bell, if you set a length' },
};

function BreathView({ kind, endAt, onEnd, onClose }: { kind: MedKind; endAt: number | null; onEnd: () => void; onClose: () => void }) {
  const { steps, title } = MEDS[kind], ROUND_SECS = roundSecs(steps), om = kind === 'om', silent = kind === 'silent';
  const [at, setAt] = useState(breathAt(0, steps));
  const [muted, setMuted] = useState(false);
  const [ended, setEnded] = useState(false);
  // leaving asks first, and the session carries on behind the question; once it has ended there's nothing to ask
  const [asking, setAsking] = useState(false);
  const leave = useRef(() => {});
  leave.current = () => { if (ended) onClose(); else setAsking((a) => !a); };
  const closeBtn = useFocusScreen(() => leave.current());
  const stay = () => { setAsking(false); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); };
  const live = useRef({ endAt, onEnd, onClose });
  live.current = { endAt, onEnd, onClose };
  useEffect(() => {
    breathSession.on = true;
    breathSession.silent = silent;
    let bell: AudioBuffer | null = null, breaths: GainNode | null = null, finished = false, shut: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      finished = true;
      setEnded(true);
      live.current.onEnd();
      if (ac && breaths) { breaths.gain.setValueAtTime(1, ac.currentTime); breaths.gain.linearRampToValueAtTime(0, ac.currentTime + 1); }
      if (ac && bell) {
        const src = ac.createBufferSource();
        src.buffer = bell;
        src.connect(ac.destination);
        src.start();
      } else if (ac && silent) {
        chime(ac);
      }
      shut = setTimeout(() => live.current.onClose(), ((bell?.duration || 0) + 1) * 1000);
    };
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ac: AudioContext | null = Ctx ? new Ctx() : null;
    ac?.resume().catch(() => {});
    let gone = false, timer: ReturnType<typeof setInterval> | undefined;
    const started = performance.now();
    const clock = setInterval(() => {
      if (finished) return;
      setAt(breathAt((performance.now() - started) / 1000, steps));
      if (live.current.endAt && Date.now() >= live.current.endAt) finish();
    }, 200);
    if (ac) (async () => {
      const load = async (url: string) => ac.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const buffers = await Promise.all(steps.map((s) => (s.sound ? load(s.sound) : null)));
      bell = await load(BELL).catch(() => null);
      if (gone || finished) return;
      breaths = ac.createGain();
      breaths.connect(ac.destination);
      const zero = ac.currentTime - (performance.now() - started) / 1000;
      let round = Math.floor((ac.currentTime - zero) / ROUND_SECS) + 1;
      const queue = () => {
        // always the next round ahead of time
        while (zero + round * ROUND_SECS < ac.currentTime + ROUND_SECS) {
          let off = round * ROUND_SECS;
          steps.forEach((s, i) => {
            const b = buffers[i];
            if (b) { const src = ac.createBufferSource(); src.buffer = b; src.connect(breaths!); src.start(zero + off); }
            off += s.secs;
          });
          round++;
        }
      };
      // the first round from where it is now: a breath already under way joins part way through
      const now = ac.currentTime - zero;
      let off = 0;
      steps.forEach((s, i) => {
        const b = buffers[i];
        if (b && now < off + s.secs) { const src = ac.createBufferSource(); src.buffer = b; src.connect(breaths!); src.start(zero + Math.max(off, now), Math.max(0, now - off)); }
        off += s.secs;
      });
      queue();
      timer = setInterval(queue, 3000);
    })().catch(() => setMuted(true));
    return () => { gone = true; breathSession.on = false; breathSession.silent = false; clearInterval(clock); clearInterval(timer); clearTimeout(shut); ac?.close().catch(() => {}); };
  }, []);
  return createPortal(
    <div className={'tt-focus tt-breath' + (om ? ' tt-om' : '')} role="dialog" aria-modal="true" aria-label={title}>
      <button ref={closeBtn} type="button" className="tt-focus-x" aria-label="End meditation" title="End (Esc)" onClick={() => leave.current()}>✕</button>
      <div className={(om || silent) && !ended ? 'tt-breath-c om' : 'tt-breath-c s' + (ended ? 2 : at.i)} aria-hidden="true" />
      <div className="tt-focus-name" aria-live="polite">{ended ? 'Time’s up' : at.step.name}</div>
      {(om || silent) && !ended ? null : <div className="tt-breath-n">{ended ? '🙏' : at.left}</div>}
      {asking && !ended ? (
        <div className="tt-breath-ask" role="alertdialog" aria-label={`Exit ${title}?`}>
          <b>Are you sure you want to exit?</b>
          <span>
            <button type="button" className="btn" autoFocus onClick={stay}>Keep going</button>
            <button type="button" className="fclear" onClick={onClose}>Yes, exit</button>
          </span>
        </div>
      ) : null}
      <small className="tt-breath-r">{muted ? 'Sound couldn’t load · ' : ''}{endAt ? (() => { const l = medLeft(endAt, Date.now(), steps); return silent ? `${l.time} left` : `${l.rounds} ${l.rounds === 1 ? 'round' : 'rounds'} left · ${l.time} left`; })() : silent ? `${at.rounds}:${String(60 - at.left).padStart(2, '0')}` : `${at.rounds} ${at.rounds === 1 ? 'round' : 'rounds'}`}</small>
    </div>,
    document.body
  );
}

// 🔖 the Time Tracker's Tags field, for the start row
const TT_TAGS = () => C.tt.f.find((f) => f.n === 'tags')!;
const MED_HERE = 'lifemgr-med-here';

/** Starts a session: until the running timer's planned end, or for the minutes given (which starts a timer for it), or open-ended. */
function Meditations() {
  const { S, add, setKey, list } = useStore();
  const [on, setOn] = useState<MedKind | null>(null);
  const [mins, setMins] = useState('');
  const run = S[RUN_KEY];
  const latest = useRef(run);
  latest.current = run;
  const deadline = run && +run.plan > 0 ? Date.parse(run.start) + run.plan * 60_000 : 0;
  const upcomingEnd = deadline > Date.now() ? deadline : null;
  // Keep the same timer tied to the session even after its deadline has passed.
  const tied = useRef<string | null>(null);
  const open = (kind: MedKind) => {
    document.documentElement.requestFullscreen?.().catch(() => {});
    tied.current = upcomingEnd ? run.start : null;
    if (!run && +mins > 0) {
      const spirit = prodCatNames(list(PROD_CATS_KEY)).find((c: string) => /spirit/i.test(c));
      const start = new Date().toISOString();
      tied.current = start;
      try { localStorage.setItem(MED_HERE, start); } catch {}
      setKey(RUN_KEY, { task: `${MEDS[kind].ic} ${MEDS[kind].title}`, todoId: '', cat: spirit || 'Other', work: '', plan: +mins, med: true, start });
    }
    setOn(kind);
  };
  const endOwn = () => {
    if (tied.current && latest.current?.start === tied.current) stopTimer(latest.current, add, setKey);
    tied.current = null;
  };
  // a reload or crash left this device's session timer going, with no screen to end it
  useEffect(() => {
    try { if (run?.med && !isSilentMedRun(run) && localStorage.getItem(MED_HERE) === run.start) stopTimer(run, add, setKey); } catch {}
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
    <div className="tt-med">
      {run ? null : <label>⏱️ For how long? (min)<input type="number" min="1" inputMode="numeric" placeholder="Optional" value={mins} onChange={(e) => setMins(e.target.value)} /></label>}
      {(Object.keys(MEDS) as MedKind[]).map((k) => <button key={k} type="button" className="fclear" title={MEDS[k].tip} onClick={() => open(k)}>{MEDS[k].ic} {MEDS[k].title}{upcomingEnd ? ' until the timer ends' : ''}</button>)}
      {on ? <BreathView kind={on} endAt={tied.current && tied.current === run?.start ? deadline : null} onEnd={endOwn} onClose={() => { endOwn(); setOn(null); }} /> : null}
    </div>
    <MeditationDndNudge />
    </>
  );
}

/** The live timer. `compact` is the Overview strip: shown only while a timer is running. */
export function Running({ compact, onOpen }: { compact?: boolean; onOpen?: () => void }) {
  const { S, setKey, add, list: every } = useStore();
  // 💼 Work: the timer is about work, so it offers work tasks and asks the business area rather than a life area
  const scope = useScope(), inWork = scope === 'work';
  const scoped = useScopedList();
  const list = inWork ? scoped : every;
  const areas = wcatValues(every);
  const cats = prodCatNames(every(PROD_CATS_KEY));
  // jobs, freelance clients and businesses a session can be logged against (Work tab); current jobs first
  const workOptions = useMemo(() => {
    const jobs = every('wk').slice().sort((a: any, b: any) => Number(!!a.end) - Number(!!b.end));
    const bizs = every('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status));
    const gigs = every('frl').filter((x: any) => !['Completed', 'Cancelled'].includes(x.status));
    return workPickOptions(every, [
      ...jobs.map((j): [string, string] => [String(j.id), jobLabel(j)]),
      ...bizs.map((b): [string, string] => [`biz:${b.id}`, `🏢 ${b.name}`]),
      ...gigs.map((x): [string, string] => [`frl:${x.id}`, `🤝 ${x.client}${x.prof ? ` · ${x.prof}` : ''}`]),
    ], 'wk');
  }, [every]);
  const run = S[RUN_KEY];
  const [now, setNow] = useState(Date.now());
  const [focus, setFocus] = useState(false);
  // ✏️ the running entry being changed (what, since when, for how long, category, tags, business): it keeps running
  const [editing, setEditing] = useState(false);
  const [editErr, setEditErr] = useState('');
  const saveRun = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const when = String(fd.get('since') || '');
    const startAt = when ? new Date(when) : new Date(run.start);
    if (isNaN(startAt.getTime()) || startAt.getTime() > Date.now()) { setEditErr('The start can’t be in the future.'); return; }
    const plan = +(fd.get('plan') || 0);
    const tags = [...new Set(fd.getAll('tags').flatMap((v) => String(v).split(',')).map((x) => x.trim().replace(/^#/, '')).filter(Boolean))];
    const { plan: _p, tags: _t, ...rest } = run;
    setKey(RUN_KEY, {
      ...rest,
      task: String(fd.get('task') || '').trim() || run.task || 'Untitled',
      start: startAt.toISOString(),
      ...(inWork ? { wcat: String(fd.get('wcat') || '') } : { cat: String(fd.get('cat') || run.cat || 'Other') }),
      ...(fd.has('work') ? { work: String(fd.get('work') || '') } : {}),
      ...(plan > 0 ? { plan } : {}),
      ...(tags.length ? { tags } : {}),
    });
    setEditErr('');
    setEditing(false);
  };
  // the category picked in the start form (picking a task or habit sets it too); Subcategory shows only for Work
  const [cat, setCat] = useState(() => (cats.includes('Work') ? 'Work' : cats[0]));
  useEffect(() => {
    if (!run) return;
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [run]);

  const start = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const selectedTodo = linkables(list).find((x) => x.id === String(fd.get('todoId') || ''));
    setKey(RUN_KEY, {
      task: String(selectedTodo?.text || fd.get('task') || '').trim() || 'Untitled',
      // a sub-activity is timed against its activity, as its ▶ does
      todoId: selectedTodo ? String(selectedTodo.act || selectedTodo.id) : '',
      cat: selectedTodo?.cat || String(fd.get('cat') || 'Other'),
      work: inWork || cat === 'Work' ? String(fd.get('work') || '') : '',
      wcat: inWork ? String(fd.get('wcat') || selectedTodo?.wcat || '') : '',
      // a planned duration (minutes): an alarm rings when it's over (Reminders); a schedule activity's, when it ends
      ...(+(fd.get('plan') || 0) > 0 ? { plan: +(fd.get('plan') || 0) } : (() => {
        if (!selectedTodo?.sch || selectedTodo.of) return {};
        const row = list(selectedTodo.sch).find((r: any) => schLink(selectedTodo.sch!, r) === selectedTodo.id);
        const m = row ? schPlanMins(onDay(row, ld(new Date()))) : 0;
        return m > 0 ? { plan: m } : {};
      })()),
      // 🔖 its tags, kept on the entry it saves
      ...(() => { const tags = [...new Set(fd.getAll('tags').flatMap((v) => String(v).split(',')).map((x) => x.trim().replace(/^#/, '')).filter(Boolean))]; return tags.length ? { tags } : {}; })(),
      start: new Date().toISOString(),
    });
  };
  const stop = () => {
    add('tt', entryFor(run));
    setKey(RUN_KEY, null);
  };

  if (run) {
    const secs = Math.max(0, Math.floor((now - new Date(run.start).getTime()) / 1000));
    const clock = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60].map((n) => String(n).padStart(2, '0')).join(':');
    return (
      <div className={'card tt-run on' + (compact ? ' compact' : '')}>
        <div>
          <div className="mu" style={{ fontSize: 13 }}>⏺ {compact ? 'Time Logger running' : 'Tracking'} {inWork ? (run.wcat ? ` · ${wcatIcon(every, run.wcat) || '🧩'} ${run.wcat}` : '') : ` · ${prodLabel(every(PROD_CATS_KEY), run.cat)}`} · since {fmtTime(hhmm(new Date(run.start)))}{+run.plan > 0 ? (secs >= run.plan * 60 ? ` · ⏰ ${run.plan} min are up` : ` · ⏱️ ${fmtDur(Math.ceil((run.plan * 60 - secs) / 60))} left of ${run.plan} min`) : ''}</div>
          <div className="tt-task">{run.task}</div>
        </div>
        <div className="tt-clock" aria-live="off">{clock}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {compact && onOpen ? <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={onOpen}>Open</button> : null}
          {/* phones without the full screen feature still get the view, filling the page */}
          <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { document.documentElement.requestFullscreen?.().catch(() => {}); setFocus(true); }}>⛶ Focus</button>
          <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { setEditErr(''); setEditing(true); }}>✏️ Edit</button>
          <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={stop}>⏹ Stop</button>
        </div>
        {focus ? <FocusView task={run.task} clock={clock} onClose={() => setFocus(false)} /> : null}
        {editing ? (
          <Popup title="✏️ Edit the running entry" onClose={() => setEditing(false)}>
            <form className="tt-run-edit" onSubmit={saveRun} style={{ display: 'grid', gap: 10 }}>
              <label>📝 What are you working on?<input name="task" defaultValue={run.task || ''} required /></label>
              <label>▶️ Started at<input name="since" type="datetime-local" defaultValue={`${ld(new Date(run.start))}T${hhmm(new Date(run.start))}`} max={`${ld(new Date())}T${hhmm(new Date())}`} /></label>
              <label>⏱️ For how long? (min)<input name="plan" type="number" min="1" inputMode="numeric" defaultValue={+run.plan > 0 ? run.plan : ''} placeholder="Optional, e.g. 25" /></label>
              {inWork ? (areas.length ? (
                <label>🧩 Business area<select name="wcat" defaultValue={run.wcat || ''}><option value="">—</option>{areas.map((a) => <option key={a} value={a}>{wcatIcon(every, a) ? `${wcatIcon(every, a)} ` : ''}{a}</option>)}</select></label>
              ) : null) : (
                <label>🏷️ Category<select name="cat" defaultValue={run.cat || ''}>{[...new Set([...(run.cat ? [run.cat] : []), ...cats])].map((c) => <option key={c} value={c}>{prodLabel(every(PROD_CATS_KEY), c)}</option>)}</select></label>
              )}
              <label>🔖 Tags<Chips f={TT_TAGS()} k="tt" hash initial={[].concat(run.tags || [])} /></label>
              {(inWork || run.cat === 'Work' || run.work) && workOptions.length ? (
                <label>💼 Which business or job
                  <PickField name="work" label="Which business or job" initial={run.work || ''} opts={workOptions} none="—" showSelectedLogo />
                </label>
              ) : null}
              {editErr ? <p role="alert" style={{ color: 'var(--rd)', margin: 0 }}>{editErr}</p> : null}
              <div className="modal-act">
                <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setEditing(false)}>Cancel</button>
                <button className="btn">💾 Save</button>
              </div>
            </form>
          </Popup>
        ) : null}
      </div>
    );
  }
  if (compact) return null;
  return (
    <form className="card tt-run" onSubmit={start} onChange={(e) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) syncTodoFields(e.currentTarget, target.name, linkables(list), pastEntries(list));
    }}>
      <label style={{ flex: '2 1 240px' }}>
        📝 What are you working on?
        <TaskSuggest list={list} />
      </label>
      <label style={{ flex: '0 1 150px' }}>
        ⏱️ For how long? (min)
        <input name="plan" type="number" min="1" inputMode="numeric" placeholder="Optional, e.g. 25" title="An alarm rings when this many minutes are up" />
      </label>
      <label style={{ flex: '1 1 200px' }}>
        🔗 Link Todo task, habit, course or schedule
        <select name="todoId" defaultValue="">
          <option value="">— Not linked —</option>
          <optgroup label="✅ Todo tasks">
            {linkables(list).filter((x) => !x.hab && !x.crs && !x.sch).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
          </optgroup>
          <optgroup label="🎯 Habits">
            {linkables(list).filter((x) => x.hab).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
          </optgroup>
          <optgroup label="🎓 Courses">
            {linkables(list).filter((x) => x.crs).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
          </optgroup>
          <optgroup label="🗓️ Current schedule">
            {linkables(list).filter((x) => x.sch === 'sch' && !x.of).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
          </optgroup>
          <optgroup label="↳ 🗓️ Current schedule sub-activities">
            {linkables(list).filter((x) => x.sch === 'sch' && x.of).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
          </optgroup>
          <optgroup label="✨ Ideal schedule">
            {linkables(list).filter((x) => x.sch === 'schi' && !x.of).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
          </optgroup>
          <optgroup label="↳ ✨ Ideal schedule sub-activities">
            {linkables(list).filter((x) => x.sch === 'schi' && x.of).map((x) => <option key={x.id} value={x.id}>{x.text}</option>)}
          </optgroup>
        </select>
      </label>
      {inWork ? <>
        <input type="hidden" name="cat" value="Work" />
        {areas.length ? (
          <label style={{ flex: '1 1 160px' }}>
            🧩 Business area
            <select name="wcat" defaultValue="">
              <option value="">—</option>
              {areas.map((a) => <option key={a} value={a}>{wcatIcon(every, a) ? `${wcatIcon(every, a)} ` : ''}{a}</option>)}
            </select>
          </label>
        ) : null}
      </> : (
        <label style={{ flex: '1 1 140px' }}>
          🏷️ Category
          {/* 🔎 type to find a category */}
          <SearchPick opts={cats.map((c) => ({ v: c, l: prodLabel(every(PROD_CATS_KEY), c) }))} value={cat} onPick={(v) => v && setCat(v)} none="Pick a category" label="Category" />
          <input type="hidden" name="cat" value={cat} />
        </label>
      )}
      {/* 🔖 tags, after the category */}
      <label style={{ flex: '1 1 180px' }}>
        🔖 Tags
        <Chips f={TT_TAGS()} k="tt" hash initial={[]} />
      </label>
      {/* the job / business / client, only for Work time */}
      {/* 👤 not in Personal mode */}
      {(inWork || (cat === 'Work' && scope !== 'life')) && workOptions.length ? (
        <label style={{ flex: '1 1 160px' }}>
          💼 Which business or job
          <PickField name="work" label="Which business or job" initial={''} opts={workOptions} none="—" showSelectedLogo />
        </label>
      ) : null}
      <button className="btn">▶ Start</button>
    </form>
  );
}

/** Bars of minutes per key, largest first. */
function TimeBars({ rows, title, colors }: { rows: [string, number][]; title?: string; colors?: Record<string, string> }) {
  if (!rows.length) return <Empty>Nothing tracked in this period.</Empty>;
  const top = Math.max(...rows.map((r) => r[1]), 1), total = rows.reduce((a, r) => a + r[1], 0);
  return (
    <div className="hb">
      {rows.slice(0, 8).map(([k, v]) => {
        const tip = `${k}: ${fmtDur(v)} · ${Math.round((v / total) * 100)}%`;
        return (
          <div className="hb-row" key={k} title={tip} tabIndex={0} aria-label={tip}>
            <span className="hb-l">{withIcon(k, title)}</span>
            <span className="hb-track"><i style={{ width: `${(v / top) * 100}%`, backgroundColor: colors?.[k] }} /></span>
            <span className="hb-v">{fmtDur(v)} <small className="mu">{Math.round((v / total) * 100)}%</small></span>
          </div>
        );
      })}
    </div>
  );
}

/** Minutes per key as bars or a pie, whichever the Analytics toggle is set to. */
function TimeChart({ title, rows, mode, colors }: { title: string; rows: [string, number][]; mode: 'pie' | 'bar'; colors?: Record<string, string> }) {
  if (mode === 'pie') return rows.length ? <Pie title={title} mode="pie" fmt={fmtDur} data={Object.fromEntries(rows)} colors={colors} /> : <Card title={title}><Empty>Nothing tracked in this period.</Empty></Card>;
  return <Card title={title}><TimeBars rows={rows} title={title} colors={colors} /></Card>;
}

function TimeAnalytics() {
  const inWork = useScope() === 'work';
  const list = useScopedList();
  const [p, setP] = useState<'today' | 'yesterday' | 'week' | 'month' | 'quarter' | 'year' | 'all'>('week');
  const [chart, setChart] = useChartMode('timetracker', 'pie');
  const t = new Date(today() + 'T12:00');
  const monday = ld(new Date(t.getFullYear(), t.getMonth(), t.getDate() - weekPos(t))); // the week's first day (Settings)
  const yesterday = ld(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1));
  const quarter = ld(new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3, 1));
  const year = `${t.getFullYear()}-01-01`;
  const from = p === 'today' ? today()
    : p === 'yesterday' ? yesterday
    : p === 'week' ? monday
    : p === 'month' ? today().slice(0, 8) + '01'
    : p === 'quarter' ? quarter
    : p === 'year' ? year
    : '';
  const to = p === 'yesterday' ? yesterday : today();
  const rows = list('tt').filter((r: any) => (!from || r.date >= from) && r.date <= to);
  const sum = (rs: any[]) => rs.reduce((a, r) => a + minsOf(r), 0);
  const group = (key: (r: any) => string) => {
    const g: Record<string, number> = {};
    rows.forEach((r: any) => { const k = key(r) || '—'; g[k] = (g[k] || 0) + minsOf(r); });
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  };
  const tasks = group((r) => String(r.task || '').trim());
  const activityColors = new Map(activities(actLists(list)).map((activity) => [activity.key, validActivityColor(activity.activityColor)]));
  const taskColors = Object.fromEntries(tasks.map(([task]) => [
    task, activityColors.get(norm(task)) || activityColors.get(norm(task.split(' › ').at(-1))),
  ]).filter(([, color]) => color)) as Record<string, string>;
  const days = new Set(rows.map((r: any) => r.date)).size || 1;
  return (
    <>
      <div className="an-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="sub" role="group" aria-label="Period" style={{ margin: 0 }}>
          {([['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['quarter', 'This quarter'], ['year', 'This year'], ['all', 'All time']] as const).map(([k, l]) => (
            <button key={k} className={p === k ? 'on' : ''} onClick={() => setP(k)}>{l}</button>
          ))}
        </div>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
          <ChartModeToggle mode={chart} setMode={setChart} />
        </span>
      </div>
      <Stats>
        <Stat l="Time tracked" v={fmtDur(sum(rows))} />
        <Stat l="Entries" v={rows.length} />
        <Stat l="Average per active day" v={fmtDur(sum(rows) / days)} s={`${days} day${days === 1 ? '' : 's'} with entries`} />
      </Stats>
      <div className="an-grid">
        {inWork
          ? <TimeChart mode={chart} title="🧩 By business area" rows={group((r) => (r.wcat ? `${wcatIcon(list, r.wcat) ? wcatIcon(list, r.wcat) + ' ' : ''}${r.wcat}` : ''))} />
          : <TimeChart mode={chart} title="🧩 By category" rows={group((r) => (r.cat ? prodLabel(list(PROD_CATS_KEY), r.cat) : ''))} />}
        <TimeChart mode={chart} title="🤝 Delegatable vs non-delegatable — time" rows={group((r) => delegationLabel(timerDelegatable(r, list)))} />
        <TimeChart mode={chart} title="📝 By task" rows={tasks} colors={taskColors} />
      </div>
    </>
  );
}

export function TimeTracker() {
  const { S, list, patch, add, setKey } = useStore();
  const actFill = useActivityFill('tt', 'task');
  const scope = useScope(), inWork = scope === 'work';
  // 👤 Personal mode: no business or job, nor business area
  const workOnly = scope === 'life' ? ['work', 'wcat'] : undefined;
  const run = S[RUN_KEY];
  // ▶ on a past entry starts the timer again on the same task and category (a running timer is stopped and saved first)
  const resume = (r: any) => {
    if (run) add('tt', entryFor(run));
    setKey(RUN_KEY, { task: String(r.task || '').trim() || 'Untitled', todoId: r.todoId || '', cat: r.cat || 'Other', work: r.work || '', wcat: r.wcat || '', start: new Date().toISOString() });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const same = (r: any) => run && run.task === (String(r.task || '').trim() || 'Untitled') && run.cat === (r.cat || 'Other');
  const todayMins = list('tt').filter((r: any) => r.date === today()).reduce((a: number, r: any) => a + minsOf(r), 0);
  return (
    <Tabbed
      label="Time Logger"
      analytics={<TimeAnalytics />}
      more={[['📅 Today', <TimeDay key="t" day={today()} />], ['⏪ Yesterday', <TimeDay key="y" day={daysAgo(1)} />], ['📱 App usage', <AppUsage key="app" />]]}
      main={
        <>
          <Running />
          <Meditations />
          <p className="mu" style={{ margin: '0 0 12px' }}>Today so far: <b style={{ color: 'var(--tx)' }}>{fmtDur(todayMins)}</b> · Forgot to start the timer? Add the entry below.</p>
          <Crud
            k="tt"
            formHide={inWork ? ['cat'] : workOnly}
            hideCols={inWork ? ['cat'] : workOnly}
            empty="Nothing tracked yet — start the timer above."
            editable
            confirmDelete="time entry"
            fieldTotals={{ mins: (rows) => fmtDur(totalMins(rows)) }}
            extra={[{
              // right after the task's name
              l: 'Track again', ic: '▶️', after: 'task',
              cell: (r) => same(r)
                ? <span className="mu" style={{ fontSize: 12 }}>⏺ Running</span>
                : <button type="button" className="ttplay" title={run ? `Stop “${run.task}” and start “${r.task}”` : `Start the timer on “${r.task}”`} onClick={() => resume(r)}>▶</button>,
            }]}
            onChange={(form, name) => { syncTodoFields(form, name, linkables(list, true), pastEntries(list)); actFill.onChange(form, name); }}
            onAdded={(r) => { if (!r.mins && r.start && r.end) patch('tt', r.id, { mins: between(r.start, r.end) }); actFill.onAdded(r); }}
            onEdited={(_, r) => { if (r.start && r.end) patch('tt', r.id, { mins: between(r.start, r.end) }); }}
          />
        </>
      }
    />
  );
}

/* ---------- 📅 A day, to the minute: each entry drawn from its exact start to its exact end ---------- */

const toMin = (t: string) => { if (!/^\d{1,2}:\d{2}/.test(String(t || ''))) return NaN; const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const fromMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const DAY_HUES = [210, 150, 30, 280, 350, 190, 90, 260, 10, 120];
const hueOf = (s: string) => DAY_HUES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % DAY_HUES.length];
const PX = 1.2; // pixels a minute: 72 px an hour

/** The entries of `day` with an exact start and end (in minutes from midnight), in order, side by side when they overlap. */
export function dayBlocks(rows: any[], day: string, run?: any, nowMin?: number) {
  const out: { r: any; s: number; e: number; lane: number; live?: boolean }[] = [];
  rows.filter((r) => r.date === day).forEach((r) => {
    const s = toMin(r.start);
    if (!Number.isFinite(s)) return;
    let e = toMin(r.end);
    if (!Number.isFinite(e)) e = s + (+r.mins || 0);
    if (e < s) e = 1440; // ran past midnight: show it to the end of this day
    out.push({ r, s, e: Math.max(e, s + 1), lane: 0 });
  });
  if (run?.start && nowMin != null) {
    const st = new Date(run.start);
    if (ld(st) === day) { const s = st.getHours() * 60 + st.getMinutes(); out.push({ r: { id: 'run', task: run.task, cat: run.cat, wcat: run.wcat }, s, e: Math.max(nowMin, s + 1), lane: 0, live: true }); }
  }
  out.sort((a, b) => a.s - b.s || a.e - b.e);
  const ends: number[] = [];
  out.forEach((b) => { let l = ends.findIndex((e) => e <= b.s); if (l < 0) l = ends.length; ends[l] = b.e; b.lane = l; });
  return { blocks: out, lanes: Math.max(1, ends.length) };
}

/** 😴 The minute a day started: the end of its morning sleep (a Sleep entry starting before noon), else null. */
export function wakeMinute(rows: any[], day: string): number | null {
  const ends = rows.filter((r) => r.date === day && isSleepEntry(r)).map((r) => {
    const s = toMin(r.start); let e = toMin(r.end);
    if (!Number.isFinite(e)) e = s + (+r.mins || 0);
    return { s, e };
  }).filter((x) => Number.isFinite(x.s) && x.s < 12 * 60 && x.e > x.s);
  return ends.length ? Math.max(...ends.map((x) => x.e)) : null;
}
/**
 * ☀️ A day as you lived it: from waking up (the morning's sleep ending) to going to sleep again. What you did after
 * midnight before sleeping, and that sleep, belong to the day before (minutes past 1440 = after midnight).
 */
export function wakeDayBlocks(rows: any[], day: string, run?: any, nowMin?: number) {
  const w = wakeMinute(rows, day) ?? 0;
  const next = (() => { const d = new Date(day + 'T12:00'); d.setDate(d.getDate() + 1); return ld(d); })();
  const wn = wakeMinute(rows, next);
  const own = dayBlocks(rows, day, run, nowMin).blocks.filter((b) => b.s >= w || b.live);
  const night = wn != null ? dayBlocks(rows, next).blocks.filter((b) => b.s < wn).map((b) => ({ ...b, s: b.s + 1440, e: b.e + 1440 })) : [];
  const out = [...own, ...night].sort((a, b) => a.s - b.s || a.e - b.e);
  const ends: number[] = [];
  out.forEach((b) => { let l = ends.findIndex((e) => e <= b.s); if (l < 0) l = ends.length; ends[l] = b.e; b.lane = l; });
  return { blocks: out, lanes: Math.max(1, ends.length) };
}

/** `inJournal`: the journal's ⏳ How I spent my day: just the timeline and totals, nothing when that day has no entries. */
export function TimeDay({ day, inJournal }: { day: string; inJournal?: boolean }) {
  const { S } = useStore();
  const list = useScopedList();
  const inWork = useScope() === 'work';
  const isToday = day === today();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { if (!isToday) return; const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, [isToday]);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const rows = list('tt');
  // ☀️ from waking up (the morning's sleep ending), not from midnight; late-night entries go to the day before
  const { blocks, lanes } = wakeDayBlocks(rows, day, isToday ? S[RUN_KEY] : null, nowMin);
  const untimed = rows.filter((r: any) => r.date === day && !Number.isFinite(toMin(r.start)));
  const label = (b: { r: any }) => String(b.r.task || 'Untitled');
  const tagOf = (r: any) => (inWork ? r.wcat || r.cat || '' : r.cat || '');
  const tracked = blocks.reduce((a, b) => a + (b.e - b.s), 0) + untimed.reduce((a: number, r: any) => a + minsOf(r), 0);
  if (!blocks.length && !untimed.length) return inJournal ? null : <Empty>Nothing tracked {isToday ? 'today yet — start the timer on the Time Logger tab' : day === daysAgo(1) ? 'yesterday' : `on ${fmtDate(day)}`}.</Empty>;
  const first = blocks.length ? Math.min(...blocks.map((b) => b.s)) : 0, last = blocks.length ? Math.max(...blocks.map((b) => b.e)) : 0;
  // the gaps nobody tracked, between the first start and the last end
  const gaps: [number, number][] = [];
  let cur = first;
  blocks.forEach((b) => { if (b.s - cur >= 5) gaps.push([cur, b.s]); cur = Math.max(cur, b.e); });
  const top = Math.floor(first / 60) * 60, bottom = Math.min(2880, Math.ceil(Math.max(last, isToday ? nowMin : 0) / 60) * 60 || 60);
  // a time past midnight (over 1440) reads as the clock time
  const at = (m: number) => fmtTime(fromMin(((m % 1440) + 1440) % 1440));
  const hours = Array.from({ length: (bottom - top) / 60 + 1 }, (_, i) => top + i * 60);
  return (
    <div className={inJournal ? 'day-spent' : undefined}>
      {inJournal ? <h4>⏳ How I spent my day</h4> : null}
      {/* the journal shows just the timeline */}
      {inJournal ? null : <Stats>
        <Stat l={`⏱️ Tracked ${isToday ? 'today' : day === daysAgo(1) ? 'yesterday' : 'that day'}`} v={fmtDur(tracked)} s={`${blocks.length + untimed.length} entries`} />
        {blocks.length ? <Stat l="▶️ First start" v={at(first)} /> : null}
        {blocks.length ? <Stat l="⏹️ Last end" v={at(last)} /> : null}
        {blocks.length ? <Stat l="⚪ Untracked in between" v={fmtDur(gaps.reduce((a, [x, y]) => a + y - x, 0))} s={`${gaps.length} gap${gaps.length === 1 ? '' : 's'} of 5 min or more`} /> : null}
      </Stats>}
      {blocks.length ? (
        <Card title={`📅 ${fmtDate(day)} · to the minute`}>
          <div className="tday" style={{ height: (bottom - top) * PX }}>
            {hours.map((m) => <div key={m} className="tday-h" style={{ top: (m - top) * PX }}><span>{at(m)}</span></div>)}
            {gaps.map(([x, y]) => <div key={`g${x}`} className="tday-gap" style={{ top: (x - top) * PX, height: (y - x) * PX }}>{(y - x) * PX >= 14 ? <small>untracked · {fmtDur(y - x)}</small> : null}</div>)}
            {blocks.map((b) => {
              const h = (b.e - b.s) * PX, hue = hueOf(tagOf(b.r) || label(b));
              return (
                <div key={`${b.r.id}-${b.s}`} className={'tday-b' + (b.live ? ' live' : '')} title={`${label(b)} · ${at(b.s)} – ${b.live ? 'now' : at(b.e)} · ${fmtDur(b.e - b.s)}`}
                  style={{ top: (b.s - top) * PX, height: Math.max(h, 3), left: `calc(56px + (100% - 56px) * ${b.lane / lanes})`, width: `calc((100% - 56px) / ${lanes} - 3px)`, background: `hsl(${hue} 70% 50% / .18)`, borderLeftColor: `hsl(${hue} 65% 45%)` }}>
                  {h >= 14 ? <><b>{b.live ? '⏺ ' : ''}{label(b)}</b> <small>{at(b.s)}–{b.live ? 'now' : at(b.e)} · {fmtDur(b.e - b.s)}{h >= 30 && tagOf(b.r) ? ` · ${tagOf(b.r)}` : ''}</small></> : null}
                </div>
              );
            })}
            {isToday && nowMin >= top && nowMin <= bottom ? <div className="tday-now" style={{ top: (nowMin - top) * PX }} /> : null}
          </div>
        </Card>
      ) : null}
      {inJournal ? null : <Card title="🧾 Entry by entry">
        <div className="tw"><table>
          <thead><tr><th>Start</th><th>End</th><th>Duration</th><th>Name</th><th>{inWork ? 'Business area' : 'Category'}</th></tr></thead>
          <tbody>
            {blocks.map((b) => <tr key={`${b.r.id}-${b.s}`}><td>{at(b.s)}</td><td>{b.live ? <span className="mu">running</span> : at(b.e)}</td><td><b>{fmtDur(b.e - b.s)}</b></td><td className="tname">{label(b)}</td><td>{tagOf(b.r) || <span className="mu">—</span>}</td></tr>)}
            {untimed.map((r: any) => <tr key={r.id}><td colSpan={2} className="mu">no start time</td><td><b>{fmtDur(minsOf(r))}</b></td><td className="tname">{r.task || 'Untitled'}</td><td>{tagOf(r) || <span className="mu">—</span>}</td></tr>)}
          </tbody>
        </table></div>
      </Card>}
    </div>
  );
}

/* ---------- App usage: time spent in Life Manager ---------- */

const secsDur = (s: number) => (s < 60 ? `${Math.round(s)}s` : fmtDur(s / 60));
const bytesDur = (bytes: number) => {
  if (!bytes) return '0 MB';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(bytes >= 10 * 1024 ** 3 ? 0 : 1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(bytes >= 100 * 1024 ** 2 ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

export function AppUsage() {
  const u = useUsage();
  const [p, setP] = useState<'today' | 'week' | 'month' | 'all'>('week');
  const t = new Date(today() + 'T12:00');
  const monday = ld(new Date(t.getFullYear(), t.getMonth(), t.getDate() - weekPos(t))); // the week's first day (Settings)
  const from = p === 'today' ? today() : p === 'week' ? monday : p === 'month' ? today().slice(0, 8) + '01' : '';
  const days = Object.entries(u).filter(([d]) => !from || d >= from);
  const total = days.reduce((a, [, x]) => a + x.t, 0);
  const dataTotal = days.reduce((a, [, x]) => a + (x.b || 0), 0);
  const active = days.filter(([, x]) => x.t > 0).length;
  const sections: Record<string, number> = {};
  days.forEach(([, x]) => Object.entries(x.s || {}).forEach(([k, v]) => (sections[k] = (sections[k] || 0) + v)));
  const secRows = Object.entries(sections).sort((a, b) => b[1] - a[1]);
  const secTop = Math.max(...secRows.map((r) => r[1]), 1);
  // last 14 days, oldest first
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = ld(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 13 + i));
    return { d, v: u[d]?.t || 0 };
  });
  const dTop = Math.max(...last14.map((x) => x.v), 1);
  const peak = last14.reduce((a, x) => (x.v > a.v ? x : a), last14[0]);
  return (
    <>
      <MobileAppUsage formatTime={secsDur} />
      <MacAppUsage formatTime={secsDur} />
      <Hint>Time spent in Life Manager, counted while the app is open on screen and you’re using it (5 minutes without any activity pauses it).</Hint>
      <div className="sub" role="group" aria-label="Period">
        {([['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['all', 'All time']] as const).map(([k, l]) => (
          <button key={k} className={p === k ? 'on' : ''} onClick={() => setP(k)}>{l}</button>
        ))}
      </div>
      <Stats>
        <Stat l="Time in app" v={secsDur(total)} />
        <Stat l="Data used" v={bytesDur(dataTotal)} />
        <Stat l="Today" v={`${secsDur(u[today()]?.t || 0)} · ${bytesDur(u[today()]?.b || 0)} data`} />
        <Stat l="Average per active day" v={secsDur(active ? total / active : 0)} s={`${active} day${active === 1 ? '' : 's'} used`} />
        <Stat l="Most used section" v={secRows[0]?.[0] || '—'} s={secRows[0] ? secsDur(secRows[0][1]) : undefined} />
      </Stats>
      <Card title="Last 14 days">
        <div className="cols" style={{ height: 160 }} role="img" aria-label={'Daily time in app: ' + last14.map((x) => `${fmtDate(x.d)} ${secsDur(x.v)}`).join(', ')}>
          {last14.map((x) => {
            const tip = `${fmtDate(x.d)}: ${secsDur(x.v)}`;
            const cur = x.d === today();
            return (
              <div className={'col' + (cur ? ' cur' : '')} key={x.d} title={tip} tabIndex={0} aria-label={tip}>
                <span className="cv">{(cur || x === peak) && x.v ? secsDur(x.v) : ''}</span>
                <span className="cbar"><i style={{ height: `${(x.v / dTop) * 100}%`, opacity: x.v ? undefined : 0 }} /></span>
                <span className="cl">{+x.d.slice(8)}</span>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="🧭 By section">
        {secRows.length ? (
          <div className="hb">
            {secRows.map(([k, v]) => {
              const tip = `${k}: ${secsDur(v)} · ${Math.round((v / total) * 100)}%`;
              return (
                <div className="hb-row" key={k} title={tip} tabIndex={0} aria-label={tip}>
                  <span className="hb-l">{withIcon(k, '🧭 By section')}</span>
                  <span className="hb-track"><i style={{ width: `${(v / secTop) * 100}%` }} /></span>
                  <span className="hb-v">{secsDur(v)} <small className="mu">{Math.round((v / total) * 100)}%</small></span>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>No usage recorded in this period yet.</Empty>
        )}
      </Card>
    </>
  );
}
