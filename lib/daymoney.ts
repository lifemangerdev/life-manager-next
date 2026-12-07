/*
 * A day's money for its journal entry, worked out from what's saved. Nothing records a debt repayment as such, so
 * "Debt cleared" is an expense marked towards a debt, or named or filed as a loan, EMI or debt; "Debt gave" is money lent, by the day the debt was added.
 */
type Lists = { inc: any[]; exp: any[]; debt: any[]; inv: any[]; bank: any[] };
const sum = (rows: any[], n = 'amt') => rows.reduce((a, r) => a + (+r[n] || 0), 0);
const about = (r: any) => `${r.desc || ''} ${r.cat || ''}`;
const dayOf = (r: any) => String(r.date || r.created || '').slice(0, 10);

export function dayMoney(date: string, l: Lists, needOrWant: (r: any) => string) {
  const inc = l.inc.filter((r) => r.date === date), exp = l.exp.filter((r) => r.date === date);
  const taken = inc.filter((r) => r.owe || r.type === 'Bank loan' || r.type === 'Debt');
  const earning = inc.filter((r) => r.type === 'Earning' && !taken.includes(r));
  const got = inc.filter((r) => !taken.includes(r) && !earning.includes(r));
  const cleared = exp.filter((r) => r.debt || /\b(emi|loan|debt|repay\w*)\b/i.test(about(r)));
  const donated = exp.filter((r) => /donat|charit/i.test(about(r)) && !cleared.includes(r));
  const spent = exp.filter((r) => !cleared.includes(r) && !donated.includes(r));
  const lentRows = l.debt.filter((r) => r.direction === 'Lent' && dayOf(r) === date), invRows = l.inv.filter((r) => dayOf(r) === date);
  const lent = sum(lentRows, 'bal');
  const invested = sum(invRows, 'cost');
  const needRows = spent.filter((r) => needOrWant(r) === 'Need'), wantRows = spent.filter((r) => needOrWant(r) === 'Want');
  const out = sum(exp) + lent + invested;
  return {
    in: sum(inc), earning: sum(earning), got: sum(got), taken: sum(taken),
    out, spent: sum(spent), needs: sum(needRows), wants: sum(wantRows),
    donated: sum(donated), cleared: sum(cleared), lent, invested,
    // the entries behind each line, to name them under it
    rows: { earning, got, taken, needs: needRows, wants: wantRows, spentOther: spent.filter((r) => !needRows.includes(r) && !wantRows.includes(r)), donated, cleared, lent: lentRows, invested: invRows },
    bank: sum(l.bank, 'bal'), debt: sum(l.debt.filter((r) => !r.direction || r.direction === 'Owed'), 'bal'),
  };
}
