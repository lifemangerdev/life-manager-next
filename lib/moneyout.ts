/*
 * Finance › Money Out: every rupee that left, in one list, read from where it's recorded — expenses (split into debt
 * repayments and donations the same way a journal day's money is), money lent (Debts › Lent) and investments made.
 */
import { debtName } from './debts';

export const OUT_KINDS = ['Expense', 'Refund given', 'Debt repayment', 'Donation', 'Money lent', 'Investment'] as const;
export type OutKind = (typeof OUT_KINDS)[number];
export const OUT_ICON: Record<OutKind, string> = { Expense: '🧾', 'Refund given': '↩️', 'Debt repayment': '🤝', Donation: '🎁', 'Money lent': '💸', Investment: '💹' };
// where each one is kept, to open it
export const OUT_PAGE: Record<OutKind, [string, string, string]> = {
  Expense: ['fin', 'exp', 'Expenses'], 'Refund given': ['fin', 'inc', 'Money In'], 'Debt repayment': ['fin', 'exp', 'Expenses'], Donation: ['fin', 'exp', 'Expenses'],
  'Money lent': ['fin', 'debt', 'Debts'], Investment: ['fin', 'invest', 'Investments'],
};
export type OutRow = { key: string; kind: OutKind; date: string; name: string; to: string; amt: number; share?: string; biz?: any; cat?: string };

const about = (r: any) => `${r.desc || ''} ${r.cat || ''}`;
const dayOf = (r: any) => String(r.date || r.created || '').slice(0, 10);

export function moneyOut(l: { exp: any[]; debt: any[]; inv: any[]; con: any[]; inc?: any[] }, debtOf: (id: any) => any): OutRow[] {
  const out: OutRow[] = [];
  // ↩️ money given back on a sale (Money In › Refunded to customer): not an expense, but it did leave
  (l.inc || []).forEach((r) => {
    const amt = +r.refunded || 0;
    if (!amt) return;
    const who = r.con ? l.con.find((c) => String(c.id) === String(r.con))?.name || '' : '';
    out.push({ key: `inc:${r.id}`, kind: 'Refund given', date: dayOf(r), name: r.notes || r.type || 'Refund', to: who, amt, share: r.share, biz: r.biz });
  });
  l.exp.forEach((r) => {
    // a group expense someone else paid didn't leave your pocket
    const amt = r.share === 'Group' && r.payer === 'Someone else paid' ? 0 : +r.amt || 0;
    if (!amt) return;
    const kind: OutKind = r.debt || /\b(emi|loan|debt|repay\w*)\b/i.test(about(r)) ? 'Debt repayment' : /donat|charit/i.test(about(r)) ? 'Donation' : 'Expense';
    const d = r.debt ? debtOf(r.debt) : null;
    out.push({ key: `exp:${r.id}`, kind, date: dayOf(r), name: r.desc || r.cat || 'Expense', to: d ? `${d.name || debtName(d, l.con)}` : String(r.merch || ''), amt, share: r.share, biz: r.biz, cat: r.cat });
  });
  l.debt.filter((r) => r.direction === 'Lent').forEach((r) => {
    const amt = +r.orig || +r.bal || 0;
    if (!amt) return;
    const who = r.con ? l.con.find((c) => String(c.id) === String(r.con))?.name || '' : '';
    out.push({ key: `debt:${r.id}`, kind: 'Money lent', date: dayOf(r), name: r.name || debtName(r, l.con), to: who, amt, share: r.share, biz: r.biz });
  });
  l.inv.forEach((r) => {
    const amt = +r.cost || 0;
    if (!amt) return;
    out.push({ key: `inv:${r.id}`, kind: 'Investment', date: dayOf(r), name: r.name || 'Investment', to: r.type || '', amt, share: r.share, biz: r.biz });
  });
  return out.sort((a, b) => b.date.localeCompare(a.date) || b.amt - a.amt);
}
