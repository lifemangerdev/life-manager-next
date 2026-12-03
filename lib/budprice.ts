import { budgetPayType } from './budgetEmi';

/** A budget item's price per piece: its current price; with none, halfway between its minimum and ideal (or whichever of them is set). Free items always cost 0. */
export const budPrice = (b: any): number => {
  if (budgetPayType(b) === 'Free') return 0;
  if (+b?.cur) return +b.cur;
  const lo = +b?.min || 0, hi = +b?.ideal || 0;
  return lo && hi ? Math.round(((lo + hi) / 2) * 100) / 100 : hi || lo;
};

/** The total of an item for Both with a work quantity: personal + work × its price; null when that doesn't apply. */
export const bothLim = (r: any) => {
  const price = budPrice(r);
  return r.share === 'Both' && +r.qtyWork && price ? ((+r.qty || 0) + +r.qtyWork) * price : null;
};

/** A variable cost grows with active customers: qty is per customer, so the total is qty × price × customers (a Both item's personal qty isn't multiplied). Null when it doesn't apply or customers aren't set. */
export const variableLim = (r: any, customers: number) => {
  const price = budPrice(r);
  if (r.ctype !== 'Variable cost' || !customers || !price || !['Work', 'Both'].includes(r.share)) return null;
  const perCustomer = r.share === 'Both' && +r.qtyWork ? +r.qtyWork : +r.qty || 1;
  const own = r.share === 'Both' && +r.qtyWork ? (+r.qty || 0) * price : 0;
  return Math.round((own + perCustomer * price * customers) * 100) / 100;
};
