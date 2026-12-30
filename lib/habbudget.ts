/**
 * A budget linked to a habit (Budget › 🎯 Habit), e.g. "Beard trimming" done on Sun, Wed and Fri at ₹50 each time:
 * the budget repeats like the habit (Weekly on its days, Daily…), its Qty is how many times that is per period, and its
 * total is Qty × its ideal price (the cost each time). Returns the fields to change, or null when nothing changes.
 */
import { budgetPayType } from './budgetEmi';
import { budPrice } from './budprice';
export function habBudgetPatch(b: any, h: any): Record<string, any> | null {
  if (!h) return null;
  const rec = (Array.isArray(h.rec) ? (h.rec[0] || 'Daily') : (h.rec || 'Daily')) as string;
  // paid on its own schedule or free: the habit is how it's used, so only usage follows it
  if (b.use || budgetPayType(b) === 'Free') {
    // used on demand has no schedule for a habit to set
    if (b.use === 'On demand') return null;
    const useDays = rec === 'Weekly' ? ([] as string[]).concat(h.days || []) : [];
    return b.use === rec && JSON.stringify(b.useDays || []) === JSON.stringify(useDays) ? null : { use: rec, useDays };
  }
  const days = rec === 'Weekly' ? ([] as string[]).concat(h.days || []) : [];
  const qty = rec === 'Weekly' && days.length ? days.length : +b.qty || 1;
  const next: Record<string, any> = { rec, days, qty: String(qty), ...(budPrice(b) ? { lim: Math.round(qty * budPrice(b) * 100) / 100 } : {}), ...(!String(b.name || '').trim() ? { name: h.name } : {}) };
  const same = Object.entries(next).every(([k, v]) => JSON.stringify(b[k] ?? (k === 'days' ? [] : '')) === JSON.stringify(v) || (k === 'qty' && +b.qty === +v));
  return same ? null : next;
}

const HABIT_REPEATS = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Every 5 years'];
/** What a habit takes from its budget (when the budget is the one saved): repeat, days, life area and the cost each time. */
export const habitFromBudget = (b: any, h?: any) => {
  // a habit is doing the thing, so it follows how often it's used (the payment's repeat when that's not set)
  const free = budgetPayType(b) === 'Free';
  const rec = b.use || b.rec;
  const normRec = Array.isArray(rec) ? (rec[0] || '') : rec;
  return {
    rec: HABIT_REPEATS.includes(normRec) ? normRec : (Array.isArray(h?.rec) ? (h?.rec[0] || 'Daily') : (h?.rec || 'Daily')),
    days: normRec === 'Weekly' ? ([] as string[]).concat((b.use ? b.useDays : b.days) || []) : [],
    cat: b.area || '',
    cost: free ? '' : b.use ? Math.round(costPerUse(b) * 100) / 100 || b.ideal || '' : b.ideal || '',
    isBud: true,
  };
};

const REPEAT_DAYS: Record<string, number> = { Daily: 1, Weekly: 7, Monthly: 365 / 12, Quarterly: 365 / 4, Yearly: 365, 'Every 5 years': 365 * 5 };
/** What one use costs: the amount paid, shared over the uses it pays for (₹429 a month, used daily: about ₹14). 0 when it can't be worked out. */
export function costPerUse(b: any) {
  if (budgetPayType(b) === 'Free') return 0;
  const pay = REPEAT_DAYS[b.rec || 'Monthly'], amt = +b.lim || 0;
  if (!b.use || !pay || !amt) return 0;
  let use = REPEAT_DAYS[b.use];
  if (!use) return 0;
  const n = ([] as string[]).concat(b.useDays || []).length;
  if (b.use === 'Weekly' && n) use = 7 / n;
  return (amt * use) / pay;
}
