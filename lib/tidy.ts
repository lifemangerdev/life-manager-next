/*
 * 🧹 Old leftovers taken out of the data, once (it only ever changes rows that still have them):
 * - `ln` on schedule Sub items: the link of the removed "linked sub-activities" feature;
 * - `pin` on vendors: the 📌 pin, now ⭐ Preferred (`pref`) — a pinned vendor becomes preferred.
 */
export function tidyData(lists: Record<string, any[] | undefined>): Record<string, any[]> {
  const out: Record<string, any[]> = {};
  for (const k of ['sch', 'schi']) {
    const rows = lists[k];
    if (!rows?.some((r) => Array.isArray(r.sub) && r.sub.some((x: any) => x && 'ln' in x))) continue;
    out[k] = rows.map((r) => (Array.isArray(r.sub) && r.sub.some((x: any) => x && 'ln' in x)
      ? { ...r, sub: r.sub.map((x: any) => { if (!x || !('ln' in x)) return x; const { ln, ...rest } = x; return rest; }) } : r));
  }
  const ven = lists.ven;
  if (ven?.some((v) => 'pin' in v)) {
    out.ven = ven.map((v) => { if (!('pin' in v)) return v; const { pin, ...rest } = v; return { ...rest, ...(rest.pref === undefined && pin ? { pref: true } : {}) }; });
  }
  return out;
}
