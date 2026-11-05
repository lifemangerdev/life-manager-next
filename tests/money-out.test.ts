import { describe, expect, it } from 'vitest';
import { moneyOut } from '@/lib/moneyout';
import { NAV } from '@/lib/config';

describe('Money Out', () => {
  const debts = [{ id: 9, direction: 'Owed', name: 'Car loan' }, { id: 8, direction: 'Lent', name: 'To Ravi', orig: 5000, bal: 2000, date: '2026-11-02' }];
  const rows = moneyOut({
    exp: [
      { id: 1, desc: 'Milk', amt: 60, date: '2026-11-03', merch: 'Blinkit' },
      { id: 2, desc: 'EMI', amt: 9000, date: '2026-11-01', debt: 9 },
      { id: 3, desc: 'Temple donation', amt: 500, date: '2026-11-01' },
      { id: 4, desc: 'Dinner', amt: 1200, date: '2026-11-01', share: 'Group', payer: 'Someone else paid' },
      { id: 5, desc: 'Nothing', amt: 0, date: '2026-11-01' },
    ],
    debt: debts, inv: [{ id: 1, name: 'Index fund', type: 'Mutual Fund', cost: 10000, created: '2026-10-20T10:00:00Z' }], con: [],
  }, (id) => debts.find((d) => d.id === +id));
  it('lists every outflow by type, newest first', () => {
    expect(rows.map((r) => [r.kind, r.amt])).toEqual([['Expense', 60], ['Money lent', 5000], ['Debt repayment', 9000], ['Donation', 500], ['Investment', 10000]]);
    expect(rows.find((r) => r.kind === 'Debt repayment')!.to).toBe('Car loan');
  });
  it('is a page in Finance, after Money In', () => {
    const subs = NAV.find((n: any) => n.k === 'fin')!.subs.map((s: any) => s.k);
    expect(subs.indexOf('out')).toBe(subs.indexOf('inc') + 1);
  });
});
