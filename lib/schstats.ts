/*
 * How much of a schedule is done. Sub-activities count by their ticks (kept until reset).
 * A main activity is done when all its sub-activities are ticked, or, having none, when it's ticked itself or the timer has run on it today.
 */
export type Rate = { done: number; total: number };
export type Completion = { main: Rate; sub: Rate; missed: number; cats: ({ cat: string } & { main: Rate; sub: Rate })[] };
export const pct = (r: Rate) => (r.total ? Math.round((r.done / r.total) * 100) : 0);

export function schCompletion(rows: any[], trackedToday: Set<string>, catOf: (r: any) => string): Completion {
  const blank = () => ({ main: { done: 0, total: 0 }, sub: { done: 0, total: 0 } });
  const all = blank(), by = new Map<string, ReturnType<typeof blank>>();
  rows.forEach((r) => {
    const items = Array.isArray(r.sub) ? r.sub.filter((x: any) => x && typeof x.t === 'string') : [];
    const ticked = items.filter((x: any) => x.d).length;
    const done = items.length ? ticked === items.length : !r.missed && (!!r.done || trackedToday.has(String(r.id)));
    const cat = catOf(r);
    if (!by.has(cat)) by.set(cat, blank());
    all.main.total++; by.get(cat)!.main.total++;
    if (done) { all.main.done++; by.get(cat)!.main.done++; }
    all.sub.total += items.length; all.sub.done += ticked;
    // 🧩 a sub-activity with its own category counts there (else under its activity's)
    items.forEach((x: any) => {
      const c = x.c ? catOf({ ...r, cat: x.c }) : cat;
      if (!by.has(c)) by.set(c, blank());
      by.get(c)!.sub.total++; if (x.d) by.get(c)!.sub.done++;
    });
  });
  return { ...all, missed: rows.filter((r) => r.missed).length, cats: [...by].map(([cat, g]) => ({ cat, ...g })).sort((a, b) => b.main.total - a.main.total || a.cat.localeCompare(b.cat)) };
}
