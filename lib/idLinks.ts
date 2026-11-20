/** the ids a 'ref' many field holds (an array, one id, or "1,2") as strings */
export const idsIn = (v: any): string[] => ([] as any[]).concat(v ?? []).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean);

/**
 * Keeps two 'ref' many fields in step (plain ids, e.g. a habit's 🧱 Problems ↔ a problem's 🎯 Related habits): row `after`
 * of `k` lists ids of `other` in `field`; each of those lists this row's id back in `back`. Ids removed (or the row
 * deleted: `after` null) are taken off the other side.
 */
export function syncIdLinks(list: (k: string) => any[], patch: (k: string, id: any, changes: any) => void, k: string, field: string, other: string, back: string, before: any, after: any) {
  const row = after || before;
  if (!row) return;
  const me = String(row.id);
  const now = new Set(idsIn(after?.[field])), was = new Set(idsIn(before?.[field]));
  const touch = (id: string, on: boolean) => {
    const r = list(other).find((x: any) => String(x.id) === id);
    if (!r) return;
    const cur = idsIn(r[back]);
    if (on && !cur.includes(me)) patch(other, r.id, { [back]: [...cur, me] });
    if (!on && cur.includes(me)) patch(other, r.id, { [back]: cur.filter((x) => x !== me) });
  };
  now.forEach((id) => touch(id, true));
  was.forEach((id) => !now.has(id) && touch(id, false));
}
