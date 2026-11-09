/**
 * 📦 A budget item's stock: how many you have (`have`) against how many it's for (its Qty, plus Qty for work when it's
 * for both). It's in stock (`stock`, which Buy ASAP, Buy today, the charts and filters go by) only when `have` covers it.
 * Items saved before `have` existed count as all there when they were in stock, else none.
 */
export const budNeed = (r: any): number => Math.max(1, (+r?.qty || 1) + (r?.share === 'Both' ? +r?.qtyWork || 0 : 0));
export const budHave = (r: any): number => (r?.have === undefined || r?.have === null || r?.have === '' ? (r?.stock ? budNeed(r) : 0) : Math.max(0, +r.have || 0));
/** The changes for having `have` of it: the count, and in stock when it covers what's needed. */
export const haveStock = (r: any, have: number) => ({ have: Math.max(0, have), stock: Math.max(0, have) >= budNeed(r) });
/** The changes for a plain in / out of stock (a bulk edit, linked software, an import): all of it, or none. */
export const stockAs = (r: any, inStock: boolean) => haveStock(r, inStock ? Math.max(budHave(r), budNeed(r)) : 0);
/** "2 / 3": what you have of what it's for. */
export const stockText = (r: any) => `${budHave(r)} / ${budNeed(r)}`;
/** Asks how many you have (pre-filled), and gives the changes to save; null when cancelled or not a number. */
export function askHave(r: any): { have: number; stock: boolean } | null {
  const v = typeof window === 'undefined' ? null : window.prompt(`How many “${r?.name || 'of it'}” do you have in stock? (it's for ${budNeed(r)})`, String(budHave(r)));
  if (v === null) return null;
  const n = Number(String(v).trim());
  return Number.isFinite(n) && n >= 0 ? haveStock(r, n) : null;
}
