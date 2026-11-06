/*
 * 📦 A place's "What's here" (budget items kept there, e.g. Home office: Study table, Chair) and each budget item's
 * 📍 Related to place are one link, kept the same from either side. An item is in one place at a time.
 */
const key = (b: any) => `bud:${b.id}`;
const itemsOf = (p: any): string[] => ([] as any[]).concat(p?.items || []).map((x) => String(x).split('@')[0]);

/** After a place is saved: the changes to make to budget items ({ id → place id or '' }). */
export function fromPlace(before: any, after: any, buds: any[]): [any, string][] {
  const was = new Set(itemsOf(before)), now = new Set(itemsOf(after));
  const out: [any, string][] = [];
  buds.forEach((b) => {
    const k = key(b);
    if (now.has(k) && String(b.plc ?? '') !== String(after.id)) out.push([b.id, String(after.id)]);
    else if (!now.has(k) && was.has(k) && String(b.plc ?? '') === String(after?.id ?? before?.id)) out.push([b.id, '']);
  });
  return out;
}

/** After a budget item is saved (or deleted, `after` null): the places whose What's here changes ({ place id → items }). */
export function fromBudget(before: any, after: any, places: any[]): [any, string[]][] {
  const item = key(after || before), to = after ? String(after.plc ?? '') : '';
  const out: [any, string[]][] = [];
  places.forEach((p) => {
    const has = itemsOf(p).includes(item), should = !!to && String(p.id) === to;
    if (should && !has) out.push([p.id, [...itemsOf(p), item]]);
    else if (!should && has) out.push([p.id, itemsOf(p).filter((x) => x !== item)]);
  });
  return out;
}
