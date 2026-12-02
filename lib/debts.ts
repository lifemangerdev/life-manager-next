import { today } from './util';

/* A debt's balance is worked out, never typed: the amount at the start, less what's been paid back. */
const key = (v: any) => String(v ?? '');
/** What's left: expenses marked towards it, or money in marked as repaying it, come off the amount. */
export function debtBalance(d: any, exp: any[], inc: any[]) {
  const paid = [...exp.filter((r) => r.debt && key(r.debt) === key(d.id)), ...inc.filter((r) => r.repay && key(r.repay) === key(d.id))].reduce((a, r) => a + (+r.amt || 0), 0);
  return Math.max(0, (+d.orig || 0) - paid);
}
/** The new state with balances brought up to date, if a debt or a payment changed. A debt with no starting amount yet keeps its balance. */
export function withDebtBalances(prev: any, next: any) {
  if (!Array.isArray(next.debt) || (prev.debt === next.debt && prev.exp === next.exp && prev.inc === next.inc)) return next;
  let changed = false;
  const debt = next.debt.map((d: any) => {
    if (d.orig === undefined || d.orig === null || d.orig === '') return d;
    const bal = d.cleared ? 0 : debtBalance(d, next.exp || [], next.inc || []);
    if (bal === d.bal) return d;
    changed = true;
    return { ...d, bal };
  });
  return changed ? { ...next, debt } : next;
}

/** What a debt saved without a name goes by: its contact, else plainly "Debt" with its date. */
export function debtName(r: any, contacts: any[]) {
  const who = contacts.find((c: any) => String(c.id) === String(r.con))?.name;
  return String(who || `Debt${r.date ? ` · ${r.date}` : ''}`);
}

export function debtDeadlineStatus(deadline: string | undefined, asOf = today()) {
  if (!deadline || !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return '';
  const days = (Date.parse(deadline) - Date.parse(asOf)) / 86_400_000;
  if (!Number.isFinite(days)) return '';
  if (days === 0) return 'Due today';
  const count = Math.abs(days);
  return `${count} ${count === 1 ? 'day' : 'days'} ${days < 0 ? 'overdue' : 'left'}`;
}
