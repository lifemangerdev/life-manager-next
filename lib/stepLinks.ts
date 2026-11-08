/*
 * 🔗 Linked sub-activities: a sub-activity (a 'Sub' checklist item) used in several schedule activities — 🪥 Toothbrushing
 * in both the Morning and Evening routine, in the Current or the Ideal schedule — is one thing: its name, photo and duration
 * stay the same everywhere. Ticks and misses stay each activity's own.
 *
 * Items with the same name are linked (`ln`, a shared id), so a rename carries on to the rest. The one that changed since
 * last time is the one copied; on a first look, the most recently edited activity's. One newly linked (just added with a
 * name already in use) takes the others' photo and duration rather than wiping them.
 */
export const STEP_KEYS = ['sch', 'schi'] as const;
type Item = { t: string; p?: any; m?: number; ln?: string; [k: string]: any };
type Ref = { k: string; row: any; i: number; item: Item; fresh?: boolean };

const norm = (s: any) => String(s ?? '').trim().toLowerCase();
const same = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const shared = (x: Item) => ({ t: x.t, p: x.p ?? null, m: x.m ?? null });
const at = (r: any) => String(r.edited || r.created || '');

/** The schedules with linked sub-activities in step: only the lists that changed, or null when nothing did. */
export function linkSteps(lists: Record<string, any[]>, prev: Record<string, any[]> | null, newId: () => string): Record<string, any[]> | null {
  // a copy of every row with its own list of items, to change in place
  const out: Record<string, any[]> = {};
  const refs: Ref[] = [];
  for (const k of STEP_KEYS) {
    out[k] = (lists[k] || []).map((r) => (Array.isArray(r.sub) ? { ...r, sub: r.sub.map((x: any) => ({ ...x })) } : r));
    out[k].forEach((row) => { if (Array.isArray(row.sub)) row.sub.forEach((item: Item, i: number) => { if (item && typeof item.t === 'string' && item.t.trim()) refs.push({ k, row, i, item }); }); });
  }
  let changed = false;
  const touched = new Set<any>();
  const set = (ref: Ref, ch: Partial<Item>) => { Object.assign(ref.item, ch); changed = true; touched.add(ref.row); };

  // 1. link items by name: a name in two or more places shares one id (keeping an id it already has)
  const byName = new Map<string, Ref[]>();
  refs.forEach((r) => byName.set(norm(r.item.t), [...(byName.get(norm(r.item.t)) || []), r]));
  byName.forEach((group) => {
    if (group.length < 2) return;
    const ln = group.find((r) => r.item.ln)?.item.ln || newId();
    group.forEach((r) => { if (r.item.ln !== ln && !r.item.ln) { set(r, { ln }); r.fresh = true; } });
  });

  // 2. what each linked item was last time (by activity and link), to tell which one was just changed
  const before = new Map<string, Item>();
  if (prev) for (const k of STEP_KEYS) (prev[k] || []).forEach((row) => { if (Array.isArray(row.sub)) row.sub.forEach((x: Item) => { if (x?.ln) before.set(`${k}|${row.id}|${x.ln}`, x); }); });

  // 3. each link's name, photo and duration, the same everywhere
  const byLink = new Map<string, Ref[]>();
  refs.forEach((r) => { if (r.item.ln) byLink.set(r.item.ln, [...(byLink.get(r.item.ln) || []), r]); });
  byLink.forEach((group) => {
    if (group.length < 2) return;
    const want = group.map((r) => JSON.stringify(shared(r.item)));
    if (want.every((w) => w === want[0])) return;
    const edited = group.filter((r) => { const b = before.get(`${r.k}|${r.row.id}|${r.item.ln}`); return b && !same(shared(b), shared(r.item)); });
    const settled = group.filter((r) => !r.fresh);
    const newest = (rs: Ref[]) => rs.slice().sort((a, b) => at(b.row).localeCompare(at(a.row)))[0];
    const src = newest(edited.length ? edited : settled.length ? settled : group);
    const val = shared(src.item);
    // nothing to copy over a photo or duration a newly linked one is missing: it takes them from the others
    if (!edited.length) {
      const order = [src, ...group.filter((r) => r !== src).sort((a, b) => at(b.row).localeCompare(at(a.row)))];
      if (val.p == null) val.p = order.find((r) => r.item.p != null)?.item.p ?? null;
      if (val.m == null) val.m = order.find((r) => r.item.m != null)?.item.m ?? null;
    }
    group.forEach((r) => {
      const ch: Partial<Item> = {};
      if (r.item.t !== val.t) ch.t = val.t;
      if (!same(r.item.p, val.p)) ch.p = val.p ?? undefined;
      if (!same(r.item.m, val.m)) ch.m = val.m ?? undefined;
      if (Object.keys(ch).length) set(r, ch);
    });
  });
  if (!changed) return null;
  const res: Record<string, any[]> = {};
  for (const k of STEP_KEYS) if (out[k].some((r) => touched.has(r))) res[k] = out[k].map((r) => (touched.has(r) ? { ...r, sub: r.sub.map((x: any) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined))) } : (lists[k] || []).find((o) => o.id === r.id) || r));
  return Object.keys(res).length ? res : null;
}

/** Where else a linked sub-activity is: the other activities' names, for a 🔗 hint. */
export const alsoIn = (ln: string | undefined, self: any, lists: Record<string, any[]>): string[] =>
  !ln ? [] : STEP_KEYS.flatMap((k) => (lists[k] || []).filter((r) => r !== self && r.id !== self?.id && Array.isArray(r.sub) && r.sub.some((x: any) => x?.ln === ln)).map((r) => `${r.title || 'Untitled'}${k === 'schi' ? ' (Ideal)' : ''}`));
