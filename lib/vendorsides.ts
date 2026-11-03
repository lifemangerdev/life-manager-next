/*
 * Vendors (Brands) follow where they're used: a name typed as a brand or middleman on an expense or budget is a vendor,
 * on the same side (personal, work or both) and for the same businesses, so it shows in Work and in the business's tab.
 */
const key = (s: any) => String(s ?? '').trim().toLowerCase();
const ids = (r: any): string[] => ([] as any[]).concat(r?.biz ?? []).map(String).filter(Boolean);
const work = (r: any) => r?.share === 'Work' || r?.share === 'Both' || ids(r).length > 0;
const personal = (r: any) => r?.share === 'Both' || (r?.share !== 'Work' && !ids(r).length);

/** The names a row buys from: its brand(s) and middleman (or middlemen). */
export const vendorNames = (r: any): string[] => [...new Set([...([] as any[]).concat(r?.brand ?? [], r?.brands ?? []), ...([] as any[]).concat(r?.merch ?? [])].map((x) => String(x).trim()).filter(Boolean))];

/** What to add and change so every vendor name used is in Vendors, on the side (and for the businesses) it's used on. `isContact`: names that are people, not vendors. */
export function vendorSync(vendors: any[], rows: any[], isContact: (name: string) => boolean = () => false) {
  const use = new Map<string, { name: string; work: boolean; personal: boolean; biz: Set<string>; cat: string }>();
  rows.forEach((r) => vendorNames(r).forEach((n) => {
    if (isContact(n)) return;
    const u = use.get(key(n)) || { name: n, work: false, personal: false, biz: new Set<string>(), cat: String(r.cat || '') };
    if (work(r)) u.work = true;
    if (personal(r)) u.personal = true;
    ids(r).forEach((b) => u.biz.add(b));
    use.set(key(n), u);
  }));
  const adds: any[] = [], patches: [any, any][] = [];
  use.forEach((u, k) => {
    const v = vendors.find((x) => key(x.name) === k);
    const share = u.work && u.personal ? 'Both' : u.work ? 'Work' : 'Personal';
    if (!v) { adds.push({ name: u.name, share, biz: [...u.biz], vcat: u.cat }); return; }
    // only ever widens: a vendor already on both sides stays so, and businesses are only added
    const was = v.share || 'Personal';
    const next = was === share || was === 'Both' ? was : (was === 'Work' && u.personal) || (was === 'Personal' && u.work) ? 'Both' : share;
    const biz = [...new Set([...ids(v), ...u.biz])];
    if (next !== was || biz.length !== ids(v).length) patches.push([v, { share: next, biz }]);
  });
  return { adds, patches };
}
