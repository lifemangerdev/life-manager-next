/*
 * 🧩 Lists › Activity list: every activity in one place — the activities of the Current and Ideal schedules and their
 * 'Sub' items, and habits and sub-habits — each once, by name, with where it's used. Editing one here changes its
 * name, duration, photo and notes everywhere it's used (a sub-activity's notes are its `n`).
 */
/** every schedule: 🗓️ Current, and the ideal ones (✨ early morning, 🦉 night owl, assisted, self-dependent, night owl self-dependent) */
export const SCHED_KEYS = ['sch', 'schi', 'scho', 'scha', 'schs', 'schos'] as const;
export type SchedKey = typeof SCHED_KEYS[number];
export type Lists = Partial<Record<SchedKey | 'hab', any[]>>;
/** The lists the Activity list reads, from the store. */
export const actLists = (list: (k: string) => any[]): Lists => Object.fromEntries([...SCHED_KEYS, 'hab'].map((k) => [k, list(k)]));
export type Use = { k: SchedKey | 'hab'; id: any; where: string; main: boolean };
export type Activity = { key: string; name: string; photo: any; mins: number | null; notes: string; delegatable: boolean; uses: Use[]; cat?: string };
/** notes: undefined leaves each place's own notes as they are */
export type Change = { name: string; mins: number | null; photo: any; notes?: string; delegatable?: boolean; cat?: string }; // cat: its life area (category), everywhere; undefined leaves each as it is

export const norm = (s: any) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const num = (v: any) => (v === '' || v == null || Number.isNaN(+v) || +v <= 0 ? null : +v);
const toM = (t: any) => { const [h, m] = String(t || '').split(':').map(Number); return Number.isNaN(h) ? -1 : h * 60 + (m || 0); };
/** A main activity's length: its minimum duration, else start to end. */
const span = (r: any) => num(r.minDur) ?? (r.from && r.to && toM(r.from) >= 0 && toM(r.to) >= 0 ? ((toM(r.to) - toM(r.from) + 1440) % 1440) || null : null);
const LABEL = { sch: ['🗓️', 'Current schedule'], schi: ['✨', 'Ideal schedule (early morning)'], scho: ['🦉', 'Ideal schedule (night owl)'], scha: ['🤝', 'Ideal schedule (assisted)'], schs: ['💪', 'Ideal schedule (self-dependent)'], schos: ['🌙', 'Ideal schedule (night owl) (self-dependent)'], hab: ['🎯', 'Habit'] } as const;

/** Every activity, sub-activity, habit and sub-habit, once each (by name), A–Z. */
export function activities(lists: Lists): Activity[] {
  const by = new Map<string, Activity>();
  const put = (name: string, photo: any, mins: any, use: Use, notes?: any, cat?: any, delegatable?: boolean) => {
    const key = norm(name);
    if (!key) return;
    const a = by.get(key) || { key, name: String(name).trim(), photo: null, mins: null, notes: '', delegatable: false, uses: [] };
    if (delegatable) a.delegatable = true;
    if (!a.photo && photo) a.photo = photo;
    if (!a.notes && String(notes ?? '').trim()) a.notes = String(notes).trim();
    if (a.mins == null) a.mins = num(mins);
    if (!a.cat && String(cat ?? '').trim()) a.cat = String(cat).trim();
    if (!a.uses.some((u) => u.k === use.k && String(u.id) === String(use.id) && u.main === use.main)) a.uses.push(use);
    by.set(key, a);
  };
  SCHED_KEYS.forEach((k) => (lists[k] || []).forEach((r) => {
    if (r.arch) return;
    put(r.title, r.photo, span(r), { k, id: r.id, where: `${LABEL[k][0]} ${LABEL[k][1]}${r.from ? ` · ${r.from}` : ''}`, main: true }, r.notes, r.cat, r.delegatable);
    if (Array.isArray(r.sub)) r.sub.forEach((x: any) => { if (x && typeof x.t === 'string') put(x.t, x.p, x.m, { k, id: r.id, where: `${LABEL[k][0]} ${r.title || 'Untitled'}`, main: false }, x.n, x.c || r.cat, x.delegatable); });
  }));
  const habs = lists.hab || [];
  habs.forEach((h) => {
    if (h.arch) return;
    const main = h.parent ? habs.find((m) => String(m.id) === String(h.parent)) : null;
    put(h.name, h.photo, num(h.minDur) ?? span(h), { k: 'hab', id: h.id, where: main ? `🎯 ${main.name || 'Habit'}` : '🎯 Habit', main: !h.parent }, h.notes, h.cat, h.delegatable);
  });
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The schedules with one activity changed: every activity and Sub item by that name gets the new name, duration and
 * photo (`rowPhoto(k, row)` gives an activity its own copy of the photo). Only the lists that changed come back.
 * Current schedule activities keep their start and end times (they have no separate duration).
 */
export function applyToSchedules(lists: Lists, key: string, ch: Change, rowPhoto: (k: string, r: any) => any, itemPhoto: any) {
  const out: Record<string, any[]> = {};
  const now = new Date().toISOString();
  SCHED_KEYS.forEach((k) => {
    let hit = false;
    const rows = (lists[k] || []).map((r) => {
      const isIt = norm(r.title) === key, inSub = Array.isArray(r.sub) && r.sub.some((x: any) => norm(x?.t) === key);
      if (!isIt && !inSub) return r;
      hit = true;
      let row = { ...r, edited: now };
      if (isIt) row = { ...row, ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), title: ch.name, photo: rowPhoto(k, r), ...(k !== 'sch' ? { minDur: ch.mins ?? '' } : {}), ...(ch.notes !== undefined ? { notes: ch.notes } : {}), ...(ch.cat !== undefined ? { cat: ch.cat } : {}) };
      if (inSub) row.sub = r.sub.map((x: any) => {
        if (norm(x?.t) !== key) return x;
        const { p, m, ...rest } = x;
        const out: any = { ...rest, ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), t: ch.name, ...(ch.mins != null ? { m: ch.mins } : {}), ...(itemPhoto ? { p: itemPhoto } : {}) };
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

/** The Activity list's activity by this name (any case and spacing), or undefined. */
export const activityNamed = (lists: Lists, name: any) => {
  const key = norm(name);
  return key ? activities(lists).find((a) => a.key === key) : undefined;
};

export const delegationLabel = (value: boolean) => value ? 'Delegatable' : 'Non-delegatable';

/** Names are shared in Activity list; linked sub-timers must resolve the step rather than its parent. */
export function timerDelegatable(entry: any, list: (k: string) => any[]): boolean {
  const link = String(entry.todoId || '');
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
