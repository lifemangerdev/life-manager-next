/*
 * 🧩 Lists › Activity list: every activity in one place — the activities of the Current and Ideal schedules and their
 * 'Sub' items, habits, sub-habits, and skills — each once, by name, with where it's used.
 */
import { DAYS } from './util';

export const SCHED_KEYS = ['sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht'] as const;
export const ACTIVITY_SCHEDULE_KEYS = [...SCHED_KEYS, 'workScheduleActivity'] as const;
export const REMOVED_ACTIVITY_KEYS = 'activityListRemoved';
export const ACTIVITY_REPEATS = ['Once', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Every 5 years'];
export const MONTH_WD = 'A weekday of the month';
export type ActivityRepeat = { rec: string | string[]; days: string[]; start: string; mby: string; mnth: string; mwd: string };
export type SchedKey = typeof ACTIVITY_SCHEDULE_KEYS[number];
export type Lists = Partial<Record<SchedKey | 'hab' | 'act' | 'sk', any[]>>;
/** The lists the Activity list reads, from the store. */
const ACTIVITY_LIST_KEYS = [...ACTIVITY_SCHEDULE_KEYS, 'hab', 'act', 'sk'] as const;
export const actLists = (list: (k: string) => any[]): Lists => Object.fromEntries(ACTIVITY_LIST_KEYS.map((k) => [k, list(k)]));
export type Use = { k: SchedKey | 'hab' | 'act' | 'sk'; id: any; where: string; main: boolean };
type Details = { activityColor?: string; share?: string; biz?: string[]; plc?: string[]; deleg?: string[]; using?: string[]; why?: string; notesHtml?: string; notesTemplate?: string };
export type Activity = Details & { key: string; name: string; photo: any; mins: number | null; notes: string; delegatable: boolean; uses: Use[]; cat?: string; repeat?: ActivityRepeat; inheritedRepeat?: ActivityRepeat };
/** Optional fields left undefined keep each use's own value. */
export type Change = Details & { name?: string; mins?: number | null; photo?: any; notes?: string; delegatable?: boolean; cat?: string; repeat?: ActivityRepeat };

/** Budget fields that also belong to an activity. Payment and usage rules are separate. */
export function budgetActivityDetails(budget: any) {
  const share = budget.share || (budget.biz?.length ? 'Work' : 'Personal');
  const place = budget.room ? `room:${budget.room}` : String(budget.plc || '');
  return {
    cat: String(budget.area || ''),
    notes: String(budget.notes || ''),
    share,
    biz: share === 'Personal' ? [] : ([] as string[]).concat(budget.biz || []).map(String).filter(Boolean),
    plc: place ? [place] : [],
  };
}

/** Budget-origin links display the current Budget details, including covers filled in after save. */
export function withBudgetActivityDetails(activity: Activity, budget: any): Activity {
  if (!budget || budget.activitySync === false) return activity;
  if (budget.activityFromBudget) {
    const shared = budgetActivityDetails(budget);
    return {
      ...activity, ...shared, photo: budget.photo || activity.photo,
      cat: shared.cat || activity.cat, notes: shared.notes || activity.notes,
      plc: shared.plc.length ? shared.plc : activity.plc,
    };
  }
  return !activity.photo && budget.photo ? { ...activity, photo: budget.photo } : activity;
}

export function activityRepeat(row: Partial<ActivityRepeat> | null | undefined): ActivityRepeat {
  const days = ([] as string[]).concat(row?.days || []);
  const rec = row?.rec || (days.length ? 'Weekly' : 'Daily');
  const isWeekly = Array.isArray(rec) ? rec.includes('Weekly') : rec === 'Weekly';
  const isMonthly = Array.isArray(rec) ? rec.includes('Monthly') : rec === 'Monthly';
  const mby = isMonthly && row?.mby === MONTH_WD ? MONTH_WD : '';
  return {
    rec, days: isWeekly ? DAYS.filter((day) => days.some((value) => String(value).toLowerCase().startsWith(day.toLowerCase()))) : [],
    start: row?.start || '',
    mby, mnth: mby ? row?.mnth || '' : '', mwd: mby ? row?.mwd || '' : '',
  };
}

/** The independently scheduled entries that can share a repeat rule. Nested steps follow their parent. */
export function activityRepeatTargets(lists: Lists, key: string, repeat: ActivityRepeat) {
  return ACTIVITY_LIST_KEYS.flatMap((k) =>
    (lists[k] || []).filter((row: any) => !row.arch
      && (k !== 'hab' || (!row.parent && !(Array.isArray(repeat.rec) ? repeat.rec.includes('Once') : repeat.rec === 'Once')))
      && norm(k === 'act' || k === 'hab' ? row.name : row.title) === key
      && (!row.rec || JSON.stringify(activityRepeat(row)) !== JSON.stringify(repeat)))
      .map((row: any) => ({ k, row })),
  );
}

export function activityDetailChanges({ activityColor, share, biz, plc, deleg, using, why, notesHtml, notesTemplate }: Details) {
  return {
    ...(activityColor !== undefined ? { activityColor: validActivityColor(activityColor) } : {}),
    ...(share !== undefined ? { share } : {}),
    ...(biz !== undefined ? { biz } : {}),
    ...(plc !== undefined ? { plc } : {}),
    ...(deleg !== undefined ? { deleg } : {}),
    ...(using !== undefined ? { uses: using } : {}),
    ...(why !== undefined ? { why } : {}),
    ...(notesHtml !== undefined ? { notesHtml } : {}),
    ...(notesTemplate !== undefined ? { notesTemplate } : {}),
  };
}

export const validActivityColor = (value: unknown): string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : '';

export const norm = (s: any) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export const roleActivityNames = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).filter((name): name is string => typeof name === 'string' && !!name.trim());

/** Update one activity's link in a role, preserving its other activities. */
export function updateRoleActivityNames(value: unknown, key: string, name: string, linked?: boolean): string[] | undefined {
  const before = roleActivityNames(value);
  const nextKey = norm(name);
  const wasLinked = before.some((item) => norm(item) === key);
  if (linked === undefined && !wasLinked) return undefined;
  if (linked === false) return wasLinked ? before.filter((item) => norm(item) !== key) : undefined;
  if (key === nextKey && wasLinked && before.includes(name)) return undefined;
  let kept = false;
  const after = before.flatMap((item) => {
    if (norm(item) !== key && norm(item) !== nextKey) return [item];
    if (kept) return [];
    kept = true;
    return [name];
  });
  if (!kept) after.push(name);
  return after;
}
const num = (v: any) => (v === '' || v == null || Number.isNaN(+v) || +v <= 0 ? null : +v);
const toM = (t: any) => { const [h, m] = String(t || '').split(':').map(Number); return Number.isNaN(h) ? -1 : h * 60 + (m || 0); };
/** A main activity's length: its minimum duration, else start to end. */
const span = (r: any) => num(r.minDur) ?? (r.from && r.to && toM(r.from) >= 0 && toM(r.to) >= 0 ? ((toM(r.to) - toM(r.from) + 1440) % 1440) || null : null);
const LABEL = { sch: ['🗓️', 'Current schedule'], schi: ['✨', 'Ideal schedule (early morning)'], scho: ['🦉', 'Ideal schedule (night owl)'], scha: ['🤝', 'Ideal schedule (assisted)'], schs: ['💪', 'Ideal schedule (self-dependent)'], schos: ['🌙', 'Ideal schedule (night owl) (self-dependent)'], schsn: ['🌙', 'Ideal schedule (night shift) (self-dependent)'], scht: ['⏱️', 'Temporary schedule'], workScheduleActivity: ['💼', 'Work schedule'], hab: ['🎯', 'Habit'] } as const;

/** Every activity, sub-activity, habit and sub-habit, once each (by name), A–Z. */
export function activities(lists: Lists): Activity[] {
  const by = new Map<string, Activity>();
  const ids = (v: unknown) => (Array.isArray(v) ? v : [v]).map((x) => String(x ?? '')).filter(Boolean);
  const put = (name: string, photo: any, mins: any, use: Use, details: any, notes?: any, cat?: any, parentRepeat?: ActivityRepeat) => {
    const key = norm(name);
    if (!key) return;
    const a: Activity = by.get(key) || { key, name: String(name).trim(), photo: null, mins: null, notes: '', delegatable: false, uses: [] };
    if (details.delegatable) a.delegatable = true;
    if (typeof details.activityColor === 'string' && (a.activityColor === undefined || use.k === 'act')) {
      a.activityColor = validActivityColor(details.activityColor);
    }
    if (!a.photo && photo) a.photo = photo;
    if (!a.why && String(details.why ?? '').trim()) a.why = String(details.why).trim();
    if (!a.notes && String(notes ?? '').trim()) a.notes = String(notes).trim();
    if (a.notesHtml === undefined && typeof details.notesHtml === 'string') {
      a.notesHtml = details.notesHtml;
      a.notesTemplate = details.notesTemplate;
    }
    if (a.mins == null) a.mins = num(mins);
    if (!a.cat && String(cat ?? '').trim()) a.cat = String(cat).trim();
    if (!a.share && details.share) a.share = details.share;
    const hasMainHabit = a.uses.some((item) => item.k === 'hab' && item.main);
    const recIsOnce = (v: any) => Array.isArray(v) ? v.includes('Once') : v === 'Once';
    const recHas = (v: any) => Array.isArray(v) ? v.length > 0 : !!v;
    if (use.main && ((!a.repeat && (recHas(details.rec) || (ACTIVITY_SCHEDULE_KEYS as readonly string[]).includes(use.k))) ||
      (use.k === 'hab' && (!a.repeat || recIsOnce(a.repeat.rec))) ||
      (use.k === 'act' && recHas(details.rec) && hasMainHabit && !recIsOnce(details.rec)))) a.repeat = activityRepeat(details);
    if (!a.inheritedRepeat && parentRepeat) a.inheritedRepeat = parentRepeat;
    for (const [key, field] of [['biz', 'biz'], ['plc', 'plc'], ['deleg', 'deleg'], ['using', 'uses']] as const) {
      const values = ids(details[field]);
      if (!a[key]?.length && values.length) a[key] = values;
    }
    if (!a.uses.some((u) => u.k === use.k && String(u.id) === String(use.id) && u.main === use.main)) a.uses.push(use);
    by.set(key, a);
  };
  ACTIVITY_SCHEDULE_KEYS.forEach((k) => (lists[k] || []).forEach((r) => {
    if (r.arch) return;
    put(r.title, r.photo, span(r), { k, id: r.id, where: `${LABEL[k][0]} ${LABEL[k][1]}${r.from ? ` · ${r.from}` : ''}`, main: true }, r, r.notes, r.cat);
    if (Array.isArray(r.sub)) r.sub.forEach((x: any) => { if (x && typeof x.t === 'string') put(x.t, x.p, x.m, { k, id: r.id, where: `${LABEL[k][0]} ${r.title || 'Untitled'}`, main: false }, x, x.n, x.c || r.cat, activityRepeat(r)); });
  }));
  const habs = lists.hab || [];
  habs.forEach((h) => {
    if (h.arch) return;
    const main = h.parent ? habs.find((m) => String(m.id) === String(h.parent)) : null;
    let ancestor = main;
    const seen = new Set([String(h.id)]);
    while (ancestor?.parent && !seen.has(String(ancestor.id))) {
      seen.add(String(ancestor.id));
      const parent = habs.find((row: any) => String(row.id) === String(ancestor.parent));
      if (!parent || seen.has(String(parent.id))) break;
      ancestor = parent;
    }
    put(h.name, h.photo, num(h.minDur) ?? span(h), { k: 'hab', id: h.id, where: main ? `🎯 ${main.name || 'Habit'}` : '🎯 Habit', main: !h.parent }, h, h.notes, h.cat, ancestor ? activityRepeat(ancestor) : undefined);
  });
  for (const row of lists.act || []) {
    put(row.name, row.photo, row.minDur, { k: 'act', id: row.id, where: '', main: true }, row, row.notes, row.cat);
  }
  for (const skill of lists.sk || []) {
    if (skill.arch) continue;
    put(skill.title, skill.photo, skill.minDur, { k: 'sk', id: skill.id, where: '🛠️ Skill', main: true }, skill, skill.notes, skill.cat);
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Update matching schedule activities and Sub items by name. Each main activity has its own copy of the photo.
 * Current schedule activities keep their start and end times (they have no separate duration).
 */
export function applyToSchedules(lists: Lists, key: string, ch: Change, rowPhoto: (k: string, r: any) => any, itemPhoto: any) {
  const out: Record<string, any[]> = {};
  const now = new Date().toISOString();
  const details = activityDetailChanges(ch);
  ACTIVITY_SCHEDULE_KEYS.forEach((k) => {
    let hit = false;
    const rows = (lists[k] || []).map((r) => {
      const isIt = norm(r.title) === key, inSub = Array.isArray(r.sub) && r.sub.some((x: any) => norm(x?.t) === key);
      if (!isIt && !inSub) return r;
      hit = true;
      let row = { ...r, edited: now };
      if (isIt) row = { ...row, ...details, ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), title: ch.name ?? r.title, ...(ch.photo !== undefined ? { photo: rowPhoto(k, r) } : {}), ...(k !== 'sch' && ch.mins !== undefined ? { minDur: ch.mins ?? '' } : {}), ...(ch.notes !== undefined ? { notes: ch.notes } : {}), ...(ch.cat !== undefined ? { cat: ch.cat } : {}) };
      if (inSub) row.sub = r.sub.map((x: any) => {
        if (norm(x?.t) !== key) return x;
        const { p, m, ...rest } = x;
        const out: any = { ...rest, ...details, ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), t: ch.name ?? x.t, ...(ch.mins === undefined ? (m != null ? { m } : {}) : ch.mins === null ? {} : { m: ch.mins }), ...(ch.photo === undefined ? (p ? { p } : {}) : itemPhoto ? { p: itemPhoto } : {}) };
        if (ch.notes !== undefined) { if (ch.notes) out.n = ch.notes; else delete out.n; }
        // a sub-activity's own life area (blank: its activity's)
        if (ch.cat !== undefined) { if (ch.cat && ch.cat !== row.cat) out.c = ch.cat; else delete out.c; }
        return out;
      });
      return row;
    });
    if (hit) out[k] = rows;
  });
  return out;
}

/** Prefer independent sources so a sub-activity cannot inherit its own parent's category. */
export function subActivitySources(list: (k: string) => any[], names: string[], removed: string[] = []) {
  const keys = new Set(names.map(norm).filter((key) => key && !removed.includes(key)));
  if (!keys.size) return new Map<string, Activity>();

  const lists: Lists = Object.fromEntries(ACTIVITY_SCHEDULE_KEYS.map((k) => [k, list(k)
    .filter((row) => keys.has(norm(row.title)))
    .map((row) => ({ ...row, sub: undefined }))]));
  lists.hab = list('hab').filter((row) => keys.has(norm(row.name)));
  lists.sk = list('sk').filter((row) => keys.has(norm(row.title)));
  const catalog = list('act').filter((row) => keys.has(norm(row.name)));
  const sources = new Map(activities(lists).map((activity) => [activity.key, activity]));
  for (const activity of activities({ act: catalog })) {
    const other = sources.get(activity.key);
    sources.set(activity.key, other ? {
      ...other, ...activity,
      photo: activity.photo || other.photo,
      cat: activity.cat || other.cat,
      mins: activity.mins ?? other.mins,
      notes: activity.notes || other.notes,
      uses: [...activity.uses, ...other.uses],
      delegatable: activity.delegatable || other.delegatable,
    } : activity);
  }
  for (const budget of list('bud')) {
    const key = norm(budget.activityKey);
    const source = sources.get(key);
    if (source) sources.set(key, withBudgetActivityDetails(source, budget));
  }
  return sources;
}

/** The Activity list's activity by this name (any case and spacing), or undefined. */
export const activityNamed = (lists: Lists, name: any) => {
  const key = norm(name);
  return key ? activities(lists).find((a) => a.key === key) : undefined;
};

export const delegationLabel = (value: boolean) => value ? 'Delegatable' : 'Non-delegatable';

/** Names are shared in Activity list; linked sub-timers must resolve the step rather than its parent. */
export function timerDelegatable(entry: any, list: (k: string) => any[]): boolean {
  const link = String(entry.todoId || '');
  if (link.startsWith('act:')) return !!list('act').find((row) => String(row.id) === link.slice(4))?.delegatable;
  if (link.startsWith('sk:')) return !!list('sk').find((row) => String(row.id) === link.slice(3))?.delegatable;
  const match = /^(schi?|schisub|schsub|hab):([^:]+)(?::(.*))?$/.exec(link);
  if (match) {
    const kind = match[1], k = kind.startsWith('schi') ? 'schi' : kind.startsWith('sch') ? 'sch' : 'hab';
    const row = list(k).find((r: any) => String(r.id) === match[2]);
    if (!row) return false;
    if (k === 'hab') return !!row.delegatable;
    let name = '';
    if (kind.endsWith('sub')) { try { name = decodeURIComponent(match[3] || ''); } catch { return false; } }
    else if (String(entry.task || '').includes(' › ')) name = String(entry.task).split(' › ').slice(1).join(' › ');
    if (name) return !!(Array.isArray(row.sub) && row.sub.find((x: any) => norm(x.t) === norm(name))?.delegatable);
    return !!row.delegatable;
  }
  return activities({ sch: list('sch'), schi: list('schi'), hab: list('hab') }).find((a) => a.key === norm(entry.task))?.delegatable || false;
}

export function delegationCounts(rows: { delegatable?: boolean }[]) {
  const counts = { Delegatable: 0, 'Non-delegatable': 0 };
  rows.forEach((r) => counts[delegationLabel(!!r.delegatable)]++);
  return counts;
}
