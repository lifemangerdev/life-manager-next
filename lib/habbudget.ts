/**
 * A budget linked to a habit (Budget › 🎯 Habit), e.g. "Beard trimming" done on Sun, Wed and Fri at ₹50 each time:
 * the budget repeats like the habit (Weekly on its days, Daily…), its Qty is how many times that is per period, and its
 * total is Qty × its ideal price (the cost each time). Returns the fields to change, or null when nothing changes.
 */
export function habBudgetPatch(b: any, h: any): Record<string, any> | null {
  if (!h) return null;
  const rec = h.rec || 'Daily';
  const days = rec === 'Weekly' ? ([] as string[]).concat(h.days || []) : [];
  const qty = rec === 'Weekly' && days.length ? days.length : +b.qty || 1;
  const next: Record<string, any> = { rec, days, qty: String(qty), ...(+b.ideal ? { lim: Math.round(qty * +b.ideal * 100) / 100 } : {}), ...(!String(b.name || '').trim() ? { name: h.name } : {}) };
  const same = Object.entries(next).every(([k, v]) => JSON.stringify(b[k] ?? (k === 'days' ? [] : '')) === JSON.stringify(v) || (k === 'qty' && +b.qty === +v));
  return same ? null : next;
}
