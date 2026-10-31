/* Exercises done daily, like a warm-up, are saved once under "Every day" instead of once per day. */
export const EVERY_DAY = 'Every day';
export const COOL_DOWN = 'Cool down';
export const onDay = (r: any, day: string) => r.day === day || r.day === EVERY_DAY || r.day === COOL_DOWN;
const key = (s: any) => String(s ?? '').trim().toLowerCase();
/** Exercises entered separately on three or more days, which could be one "Every day" exercise. */
export function repeatedExercises(rows: any[]) {
  const by = new Map<string, any[]>();
  rows.filter((r) => r.day !== EVERY_DAY && r.day !== COOL_DOWN && key(r.ex)).forEach((r) => by.set(key(r.ex), [...(by.get(key(r.ex)) || []), r]));
  return [...by.values()].filter((g) => new Set(g.map((r) => r.day)).size >= 3).map((g) => ({ name: String(g[0].ex).trim(), rows: g, days: new Set(g.map((r) => r.day)).size }));
}

/** A muscle and all those under it (Leg: Calves, Hamstrings…), by name in lower case. */
export function muscleFamily(muscles: any[], name: any): Set<string> {
  const out = new Set([key(name)]);
  const root = muscles.find((m) => key(m.name) === key(name));
  const walk = (m: any) => muscles.filter((x) => String(x.parent ?? '') === String(m.id) && !out.has(key(x.name))).forEach((x) => { out.add(key(x.name)); walk(x); });
  if (root) walk(root);
  return out;
}

/** The muscle a row counts under: the main muscle above it, or its own name if it isn't on the list. */
function mainMuscle(muscles: any[], name: any) {
  let m = muscles.find((x) => key(x.name) === key(name));
  const seen = new Set<any>();
  while (m?.parent && !seen.has(m.id)) { seen.add(m.id); const up = muscles.find((x) => String(x.id) === String(m.parent)); if (!up) break; m = up; }
  return m ? String(m.name).trim() : String(name ?? '').trim();
}
/** Planned sets per main muscle and day; an exercise with no sets set counts as one, and every-day ones on each day. */
export function muscleHeat(rows: any[], muscles: any[], days: string[]) {
  const by = new Map<string, { name: string; byDay: Record<string, number>; total: number }>();
  rows.forEach((r) => {
    const name = mainMuscle(muscles, r.mus);
    if (!name || !key(r.ex)) return;
    const on = days.filter((d) => onDay(r, d));
    if (!on.length) return;
    const row = by.get(key(name)) || { name, byDay: {}, total: 0 };
    on.forEach((d) => { const n = +r.sets || 1; row.byDay[d] = (row.byDay[d] || 0) + n; row.total += n; });
    by.set(key(name), row);
  });
  muscles.filter((m) => !m.parent && m.name && !by.has(key(m.name))).forEach((m) => by.set(key(m.name), { name: String(m.name).trim(), byDay: {}, total: 0 }));
  return [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}
/** What the plan has on a date, from `from` on (it repeats weekly, so it can't say about days gone). */
export const workoutOn = (date: string, dayName: string, rows: any[], from: string) => (date < from ? [] : rows.filter((r) => onDay(r, dayName) && key(r.ex)).map((r) => String(r.ex).trim()));

/** The life area a workout's time goes under: yours for fitness, whatever you've called it. */
export const fitnessCategory = (names: string[]) => names.find((n) => /physical|fitness|gym|workout|exercise/i.test(n)) || names.find((n) => /health/i.test(n)) || 'Other';
