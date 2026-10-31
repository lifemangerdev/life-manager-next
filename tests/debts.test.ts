import { describe, expect, it } from 'vitest';
import { debtBalance, withDebtBalances } from '@/lib/debts';
import { upgrade } from '@/lib/upgrade';

describe('a debt balance', () => {
  const d = { id: 1, orig: 1000, bal: 1000 };
  it('is the amount less what has been paid back', () => {
    expect(debtBalance(d, [{ debt: 1, amt: 300 }, { debt: 2, amt: 50 }, { amt: 70 }], [{ repay: '1', amt: 100 }])).toBe(600);
  });
  it('never goes below zero', () => {
    expect(debtBalance(d, [{ debt: 1, amt: 5000 }], [])).toBe(0);
  });
  it('updates when a payment is added, changed or removed', () => {
    const start = { debt: [d], exp: [], inc: [] };
    const paid = withDebtBalances(start, { ...start, exp: [{ id: 9, debt: 1, amt: 200 }] });
    expect(paid.debt[0].bal).toBe(800);
    expect(withDebtBalances(paid, { ...paid, exp: [] }).debt[0].bal).toBe(1000);
  });
  it('leaves everything alone when nothing relevant changed', () => {
    const s = { debt: [d], exp: [], inc: [], other: 1 };
    const next = { ...s, other: 2 };
    expect(withDebtBalances(s, next)).toBe(next);
  });
  it('starts existing debts from what they have today', () => {
    const out = upgrade({ debt: [{ id: 1, bal: 400 }, { id: 2, bal: 900, orig: 1000 }] });
    expect(out.debt.map((x: any) => [x.orig, x.bal])).toEqual([[400, 400], [1000, 900]]);
  });
});
