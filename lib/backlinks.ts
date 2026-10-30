/**
 * Keeps a 'links' field in step on both sides: row `after` of `k` links "coll:id"s in `field`, and each of those rows
 * lists "k:id" back in its `back` field (e.g. a budget item's 📄 Documents ↔ a document's 🎯 Budget items).
 * Links added are added on the other side too, and ones removed (or the row deleted: `after` null) are taken off it.
 */
export function syncBackLinks(list: (k: string) => any[], patch: (k: string, id: any, changes: any) => void, k: string, field: string, back: string, before: any, after: any) {
  const row = after || before;
  if (!row) return;
  const me = `${k}:${row.id}`;
  const now = new Set<string>([].concat(after?.[field] || []));
  const was = new Set<string>([].concat(before?.[field] || []));
  const touch = (key: string, on: boolean) => {
    const [c, id] = key.split(':');
    const r = list(c).find((x: any) => String(x.id) === id);
    if (!r) return;
    const cur: string[] = [].concat(r[back] || []);
    if (on && !cur.includes(me)) patch(c, r.id, { [back]: [...cur, me] });
    if (!on && cur.includes(me)) patch(c, r.id, { [back]: cur.filter((x) => x !== me) });
  };
  now.forEach((key) => touch(key, true));
  was.forEach((key) => !now.has(key) && touch(key, false));
}
