/*
 * 📒 Accounting: every expense and money in is put under an accounting head (what it is to the books), and from those
 * come a profit & loss account, a cash flow statement and a balance sheet. Cash basis: something counts when the money
 * moves, which is what the app records. A head you pick on a row wins; else it's worked out from what the row already says.
 */
import { myShare } from './config';
export { DEBT_TERMS, EXP_HEADS, INC_HEADS } from './config';

/** An expense's head: as picked, else a debt repayment, a budget's direct cost, or else running costs. */
export function expHead(e: any, budget?: any): string {
  if (e?.acct) return e.acct;
  if (e?.debt) return 'Loan repayment';
  if (budget?.cdir === 'Direct cost') return 'Cost of goods sold';
  return 'Operating expense';
}
/** Money in's head: as picked, else a loan you took (or one ticked "I owe it"), one repaid to you, an investor's money for a share, earnings, or other. */
export function incHead(r: any): string {
  if (r?.acct) return r.acct;
  if (r?.repay) return 'Loan recovered';
  if (r?.owe || r?.type === 'Bank loan' || r?.type === 'Debt') return 'Loan received';
  if (r?.type === 'Investor (equity)') return 'Capital introduced';
  if (r?.type === 'Earning') return 'Revenue';
  if (r?.type === 'Refund') return 'Refund received';
  return 'Other income';
}

type Line = [string, number];
const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
const byKey = (rows: any[], key: (r: any) => string, amt: (r: any) => number): Line[] => {
  const m = new Map<string, number>();
  rows.forEach((r) => m.set(key(r) || 'Uncategorised', (m.get(key(r) || 'Uncategorised') || 0) + amt(r)));
  return [...m].map(([k, v]): Line => [k, Math.round(v * 100) / 100]).sort((a, b) => b[1] - a[1]);
};
const inRange = (from: string, to: string) => (r: any) => (!from || String(r.date || '') >= from) && (!to || String(r.date || '') <= to);
// your part of a shared expense is what you spent
const expAmt = (e: any) => (e?.share === 'Group' ? myShare(e) : +e?.amt || 0);

/** Profit & loss for a period: revenue less cost of goods (gross profit), less running costs, plus other income. */
export function profitAndLoss(exps: any[], incs: any[], budgetOf: (e: any) => any, from = '', to = '', catOf: (e: any) => string = (e) => e.cat, rfds: any[] = []) {
  const E = exps.filter(inRange(from, to)), I = incs.filter(inRange(from, to)), R = rfds.filter(inRange(from, to));
  const head = (e: any) => expHead(e, budgetOf(e));
  let revenue = sum(I.filter((r) => incHead(r) === 'Revenue').map((r) => +r.amt || 0));
  const cogsRows = E.filter((e) => head(e) === 'Cost of goods sold'), opexRows = E.filter((e) => head(e) === 'Operating expense');
  const cogs = sum(cogsRows.map(expAmt));
  let opex = sum(opexRows.map(expAmt));
  const other = sum(I.filter((r) => incHead(r) === 'Other income').map((r) => +r.amt || 0));
  // ↩️ refunds given back (Money Out) come off revenue, refunds got back off running costs
  const refundsGiven = sum(R.map((r) => +r.amt || 0));
  const refundsIn = sum(I.filter((r) => incHead(r) === 'Refund received').map((r) => +r.amt || 0));
  const sales = revenue;
  revenue = Math.round((sales - refundsGiven) * 100) / 100;
  opex = Math.round((opex - refundsIn) * 100) / 100;
  const gross = Math.round((revenue - cogs) * 100) / 100, operating = Math.round((gross - opex) * 100) / 100;
  return {
    sales, refundsGiven, refundsIn, revenue, cogs, cogsLines: byKey(cogsRows, catOf, expAmt), gross, opex, opexLines: byKey(opexRows, catOf, expAmt), operating, other,
    net: Math.round((operating + other) * 100) / 100,
    margin: revenue ? Math.round(((operating + other) / revenue) * 1000) / 10 : null,
  };
}

/** Where cash came from and went in a period: running the business or home, investing, and financing. */
export function cashFlow(exps: any[], incs: any[], budgetOf: (e: any) => any, from = '', to = '', rfds: any[] = []) {
  const E = exps.filter(inRange(from, to)), I = incs.filter(inRange(from, to));
  const out = (h: string) => sum(E.filter((e) => expHead(e, budgetOf(e)) === h).map(expAmt));
  const inn = (h: string) => sum(I.filter((r) => incHead(r) === h).map((r) => +r.amt || 0));
  const refunded = sum(rfds.filter(inRange(from, to)).map((r) => +r.amt || 0));
  const operating = Math.round((inn('Revenue') - refunded + inn('Other income') + inn('Refund received') - out('Cost of goods sold') - out('Operating expense')) * 100) / 100;
  const investing = Math.round((inn('Asset sale') + inn('Loan recovered') - out('Asset purchase') - out('Investment made')) * 100) / 100;
  const financing = Math.round((inn('Loan received') + inn('Capital introduced') - out('Loan repayment') - out('Owner’s drawings')) * 100) / 100;
  return {
    operating, investing, financing, net: Math.round((operating + investing + financing) * 100) / 100,
    lines: {
      operating: [['Money in from revenue', inn('Revenue')], ['Other income', inn('Other income')], ['Cost of goods paid', -out('Cost of goods sold')], ['Running costs paid', -out('Operating expense')], ['Refunds received', inn('Refund received')], ['Refunds given', -refunded]] as Line[],
      investing: [['Assets bought', -out('Asset purchase')], ['Investments made', -out('Investment made')], ['Assets sold', inn('Asset sale')], ['Loans you gave, repaid', inn('Loan recovered')]] as Line[],
      financing: [['Loans taken', inn('Loan received')], ['Capital put in', inn('Capital introduced')], ['Loans repaid', -out('Loan repayment')], ['Owner’s drawings', -out('Owner’s drawings')]] as Line[],
    },
  };
}

/**
 * The balance sheet now: what's owned (cash, money owed to you, investments at today's value, assets bought at cost) and
 * what's owed (debts, short and long term), the difference being equity (your net worth). It always balances:
 * assets = liabilities + equity.
 */
export function balanceSheet({ banks, cashInHand, debts, invs, exps }: { banks: any[]; cashInHand: number; debts: any[]; invs: any[]; exps: any[] }) {
  const bank = sum(banks.map((b) => +b.bal || 0));
  const receivable = sum(debts.filter((d) => d.direction === 'Lent').map((d) => +d.bal || 0));
  const investments = sum(invs.map((v) => +v.val || +v.cost || 0)), invCost = sum(invs.map((v) => +v.cost || 0));
  const fixed = sum(exps.filter((e) => expHead(e) === 'Asset purchase').map(expAmt));
  const owed = debts.filter((d) => !d.direction || d.direction === 'Owed');
  // 📆 long term: due more than a year from now (its 🎯 Due / deadline date), else as picked before
  const yearOn = (() => { const x = new Date(); x.setFullYear(x.getFullYear() + 1); return x.toISOString().slice(0, 10); })();
  const longTerm = (d: any) => (d.due ? String(d.due) > yearOn : d.term === 'Long term');
  const shortDebt = sum(owed.filter((d) => !longTerm(d)).map((d) => +d.bal || 0)), longDebt = sum(owed.filter(longTerm).map((d) => +d.bal || 0));
  const current = Math.round((bank + cashInHand + receivable) * 100) / 100, nonCurrent = Math.round((investments + fixed) * 100) / 100;
  const assets = Math.round((current + nonCurrent) * 100) / 100, liabilities = Math.round((shortDebt + longDebt) * 100) / 100;
  return {
    bank, cashInHand, receivable, current, investments, invGain: Math.round((investments - invCost) * 100) / 100, fixed, nonCurrent, assets,
    shortDebt, longDebt, liabilities, equity: Math.round((assets - liabilities) * 100) / 100,
    debtLines: owed.map((d): Line => [String(d.name || 'Debt'), +d.bal || 0]),
  };
}

/** The Indian financial year a date is in, April to March: its first and last day and its name ("FY 2026–27"). */
export function finYear(d: string) {
  const y = +d.slice(0, 4), start = +d.slice(5, 7) >= 4 ? y : y - 1;
  return { from: `${start}-04-01`, to: `${start + 1}-03-31`, label: `FY ${start}–${String(start + 1).slice(2)}` };
}
