/* Exercises done daily, like a warm-up, are saved once under "Every day" instead of once per day. */
export const EVERY_DAY = 'Every day';
export const onDay = (r: any, day: string) => r.day === day || r.day === EVERY_DAY;
const key = (s: any) => String(s ?? '').trim().toLowerCase();
/** Exercises entered separately on three or more days, which could be one "Every day" exercise. */
export function repeatedExercises(rows: any[]) {
  const by = new Map<string, any[]>();
  rows.filter((r) => r.day !== EVERY_DAY && key(r.ex)).forEach((r) => by.set(key(r.ex), [...(by.get(key(r.ex)) || []), r]));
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
