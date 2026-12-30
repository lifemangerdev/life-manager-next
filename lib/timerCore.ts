import { ld } from './util';
export const RUN_KEY = 'ttRun'; // the running timer lives in the store so it survives reloads

export const fmtDur = (mins: number) => {
  const m = Math.round(mins);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
};
const hhmm = (d: Date) => d.toTimeString().slice(0, 5);
/** Minutes between two "HH:MM" times; an end before the start means it ran past midnight. */
export const between = (a: string, b: string) => {
  if (!a || !b) return 0;
  const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number);
  const d = h2 * 60 + m2 - (h1 * 60 + m1);
  return d < 0 ? d + 1440 : d;
};
export const minsOf = (r: any) => +r.mins || between(r.start, r.end);

export function startTimerForTodo(todo: any, run: any, add: (k: string, row: any) => void, setKey: (k: string, value: any) => void) {
  if (run) add('tt', entryFor(run));
  setKey(RUN_KEY, {
    task: String(todo.text || '').trim() || 'Untitled',
    todoId: String(todo.id),
    cat: todo.cat || 'Other',
    work: todo.cat === 'Work' ? todo.work || '' : '',
    wcat: todo.cat === 'Work' ? todo.wcat || '' : '',
    start: new Date().toISOString(),
  });
}

/** A habit's value in a timer's / entry's link (`todoId`), next to Todo task ids. */
export const habLink = (h: any) => `hab:${h.id}`;

/** Start the timer on a habit (a running timer is stopped and saved first). */
export function startTimerForHabit(h: any, run: any, add: (k: string, row: any) => void, setKey: (k: string, value: any) => void) {
  if (run) add('tt', entryFor(run));
  setKey(RUN_KEY, { task: String(h.name || '').trim() || 'Untitled', todoId: habLink(h), cat: h.cat || 'Other', work: h.cat === 'Work' ? h.work || '' : '', wcat: h.cat === 'Work' ? h.wcat || '' : '', start: new Date().toISOString() });
}

/** Start the timer on any activity (e.g. a schedule's), optionally linked (`todoId`); a running timer is stopped and saved first. */
// `plan` (minutes): when it rings ⏰ time's up (a schedule activity's: until it ends)
export function startTimerFor(task: string, cat: string, todoId: string, run: any, add: (k: string, row: any) => void, setKey: (k: string, value: any) => void, plan = 0) {
  if (run) add('tt', entryFor(run));
  setKey(RUN_KEY, { task: String(task || '').trim() || 'Untitled', todoId, cat: cat || 'Other', work: '', ...(plan > 0 ? { plan } : {}), start: new Date().toISOString() });
}

/**
 * ⏰ A schedule activity's timer rings when the activity ends: started during it, the minutes left until its end time;
 * started before or after it, its whole length. 0 when it has no end time.
 */
export function schPlanMins(r: any, now = new Date()): number {
  const m = (t: any) => { const x = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return x ? +x[1] * 60 + +x[2] : -1; };
  const s = m(r?.from), e = m(r?.to);
  if (e < 0) return 0;
  const n = now.getHours() * 60 + now.getMinutes();
  const dur = s >= 0 ? (e - s + 1440) % 1440 : 0;
  const left = (e - n + 1440) % 1440;
  if (!dur) return left;
  return left > 0 && left <= dur ? left : dur;
}

/** A course's value in a timer's / entry's link (`todoId`), like a habit's. */
export const crsLink = (c: any) => `crs:${c.id}`;

/** Start the timer on a course (a running timer is stopped and saved first); filed under Study. */
export function startTimerForCourse(c: any, run: any, add: (k: string, row: any) => void, setKey: (k: string, value: any) => void) {
  if (run) add('tt', entryFor(run));
  setKey(RUN_KEY, { task: String(c.title || '').trim() || 'Untitled', todoId: crsLink(c), cat: 'Study', work: '', start: new Date().toISOString() });
}

/** A schedule activity's value in a timer's / entry's link (`todoId`): "sch:<id>" (current) or "schi:<id>" (ideal). */
export const schLink = (k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' | 'workScheduleActivity', r: any) => `${k}:${r.id}`;
/** One of its ☑️ Sub items: "schsub:<id>:<name>" / "schisub:<id>:<name>" (by name, so moving items around keeps the link). */
export const schSubLink = (k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' | 'workScheduleActivity', r: any, t: string) => `${k}sub:${r.id}:${encodeURIComponent(String(t).trim())}`;

/** Match the activity's own timer while allowing legacy sub-activity timers to share its link. */
export const scheduleMainTimerMatches = (run: any, k: Parameters<typeof schLink>[0], r: any) =>
  run?.todoId === schLink(k, r) && !String(run.task || '').startsWith(`${String(r.title || '').trim()} › `);

/** ☑️ A timer (or time entry) for a sub-activity of a schedule activity: no "time's up" alarm for it. */
export const isSchSubRun = (run: any) => !!run && (/^sch(?:i|o|a|s|os|sn|t)?sub:/.test(String(run.todoId || '')) || (/^sch(?:i|o|a|s|os|sn|t)?:/.test(String(run.todoId || '')) && String(run.task || '').includes(' › ')));

/** ⏰ a timer started for a schedule activity (or one of its sub-activities): its end is the activity's, so no "time's up" rings */
export const isSchRun = (run: any) => !!run && /^(?:sch(?:i|o|a|s|os|sn|t)?(?:sub)?|workScheduleActivity):/.test(String(run.todoId || ''));

/** Stop the running timer and save its entry. */
export function stopTimer(run: any, add: (k: string, row: any) => void, setKey: (k: string, value: any) => void) {
  if (run) add('tt', entryFor(run));
  setKey(RUN_KEY, null);
}

/** The finished entry for a running timer. */
export const entryFor = (run: any) => {
  const s = new Date(run.start), e = new Date();
  return {
    id: Date.now(), date: ld(s), task: run.task, todoId: run.todoId || '', cat: run.cat, ...(Array.isArray(run.tags) && run.tags.length ? { tags: run.tags } : {}), work: run.work || '', wcat: run.wcat || '', start: hhmm(s), end: hhmm(e),
    mins: Math.max(1, Math.round((e.getTime() - s.getTime()) / 6e4)), notes: '', created: e.toISOString(),
  };
};


/** Match a schedule timer, including sub-activities stored against their parent activity. */
export function scheduleTimerMatches(run: any, k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' | 'workScheduleActivity', r: any, sub?: string) {
  if (!run) return false;
  const link = schLink(k, r);
  if (sub !== undefined) return run.todoId === schSubLink(k, r, sub)
    || (run.todoId === link && run.task === `${String(r.title || '').trim()} › ${String(sub).trim()}`);
  return run.todoId === link || String(run.todoId || '').startsWith(`${k}sub:${r.id}:`);
}
