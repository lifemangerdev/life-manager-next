// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { balanceSheet, cashFlow, expHead, finYear, incHead, profitAndLoss } from '@/lib/accounts';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const buds = [{ id: 1, name: 'Flour', cdir: 'Direct cost' }];
const exps = [
  { id: 1, date: '2026-10-05', amt: 3000, cat: 'Ingredients', bud: 1, biz: ['7'] },
  { id: 2, date: '2026-10-06', amt: 2000, cat: 'Rent', biz: ['7'] },
  { id: 3, date: '2026-10-07', amt: 50000, cat: 'Equipment', acct: 'Asset purchase', biz: ['7'] },
  { id: 4, date: '2026-10-08', amt: 5000, cat: 'Loan', debt: 9, biz: ['7'] },
  { id: 5, date: '2026-10-09', amt: 900, cat: 'Food', share: 'Group', split: 'Equal', with: ['a', 'b'] },
];
const incs = [
  { id: 1, date: '2026-10-10', amt: 12000, type: 'Earning', biz: ['7'] },
  { id: 2, date: '2026-10-11', amt: 100000, type: 'Bank loan', biz: ['7'] },
  { id: 3, date: '2026-10-12', amt: 500, type: 'Friends' },
];
const bOf = (e: any) => buds.find((b) => String(b.id) === String(e.bud));

it('puts each row under an accounting head', () => {
  expect(expHead(exps[0], bOf(exps[0]))).toBe('Cost of goods sold');
  expect(expHead(exps[1])).toBe('Operating expense');
  expect(expHead(exps[2])).toBe('Asset purchase');
  expect(expHead(exps[3])).toBe('Loan repayment');
  expect(incHead(incs[0])).toBe('Revenue');
  expect(incHead(incs[1])).toBe('Loan received');
  expect(incHead({ type: 'Earning', owe: true })).toBe('Loan received');
  expect(incHead({ repay: 3 })).toBe('Loan recovered');
  expect(incHead(incs[2])).toBe('Other income');
  // an investor's money for a share is equity: financing, not income
  expect(incHead({ type: 'Investor (equity)' })).toBe('Capital introduced');
  expect(profitAndLoss([], [{ type: 'Investor (equity)', amt: 500000, date: '2026-10-01' }], () => null).net).toBe(0);
  expect(cashFlow([], [{ type: 'Investor (equity)', amt: 500000, date: '2026-10-01' }], () => null).financing).toBe(500000);
});

it('profit and loss leaves out assets bought and loans', () => {
  const pl = profitAndLoss(exps.slice(0, 4), incs.slice(0, 2), bOf);
  expect(pl).toMatchObject({ revenue: 12000, cogs: 3000, gross: 9000, opex: 2000, operating: 7000, other: 0, net: 7000 });
  expect(pl.opexLines).toEqual([['Rent', 2000]]);
  // your share of a group expense is what you spent
  expect(profitAndLoss([exps[4]], [], bOf).opex).toBe(300);
  expect(profitAndLoss(exps, incs, bOf, '2026-11-01', '2026-11-30').revenue).toBe(0);
});

it('cash flow splits running, investing and financing', () => {
  const cf = cashFlow(exps.slice(0, 4), incs.slice(0, 2), bOf);
  expect(cf).toMatchObject({ operating: 7000, investing: -50000, financing: 95000, net: 52000 });
});

it('the balance sheet balances', () => {
  const bs = balanceSheet({ banks: [{ bal: 60000 }], cashInHand: 1000, debts: [{ name: 'Bank', bal: 95000, term: 'Long term' }, { name: 'Card', bal: 5000 }, { name: 'To Ravi', bal: 2000, direction: 'Lent' }], invs: [{ cost: 10000, val: 12000 }], exps: [exps[2]] });
  expect(bs).toMatchObject({ bank: 60000, receivable: 2000, current: 63000, investments: 12000, invGain: 2000, fixed: 50000, assets: 125000, shortDebt: 5000, longDebt: 95000, liabilities: 100000, equity: 25000 });
  expect(bs.assets).toBe(bs.liabilities + bs.equity);
});

it('the financial year runs April to March', () => {
  expect(finYear('2026-11-03')).toEqual({ from: '2026-04-01', to: '2027-03-31', label: 'FY 2026–27' });
  expect(finYear('2027-02-10').label).toBe('FY 2026–27');
});

it('Finance › Statements shows all three, with a tab for each business', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const rows: Record<string, any[]> = { exp: exps, inc: incs, bud: buds, biz: [{ id: 7, name: 'Owala’s Kitchen' }], bank: [], debt: [], inv: [] };
  const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
  vi.doMock('@/lib/store', async (o: any) => ({ ...(await o()), useStore: () => store }));
  const { Statements } = await import('@/components/pages/statements');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Statements)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Owala/.test(b.textContent || '')) as HTMLElement).click(); });
  const sel = el.querySelector('select') as HTMLSelectElement;
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  await act(async () => { set.call(sel, 'all'); sel.dispatchEvent(new Event('change', { bubbles: true })); });
  const text = el.textContent!;
  for (const x of ['Profit & loss', 'Gross profit', 'Net profit', 'Cash flow', 'Balance sheet', 'Owner’s equity']) expect(text, x).toContain(x);
  expect(text).toContain('₹7,000');
  await act(async () => { root.unmount(); });
});

it('📆 a debt due more than a year away is long term (its Due / deadline date decides, else what was picked)', async () => {
  const { balanceSheet } = await import('@/lib/accounts');
  const far = new Date(); far.setFullYear(far.getFullYear() + 3);
  const near = new Date(); near.setMonth(near.getMonth() + 2);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const bs: any = balanceSheet({ banks: [], cashInHand: 0, debts: [{ bal: 100, due: iso(far) }, { bal: 10, due: iso(near), term: 'Long term' }, { bal: 1, term: 'Long term' }], invs: [], exps: [] });
  expect(JSON.stringify(bs)).toBeTruthy();
  const vals = Object.values(bs).filter((v) => typeof v === 'number') as number[];
  expect(vals).toContain(101); // long term: the far one, and the older pick
  expect(vals).toContain(10); // short term: due in two months
});
