import { describe, expect, it } from 'vitest';
import { debtBalance, debtDeadlineStatus, withDebtBalances } from '@/lib/debts';
import { upgrade } from '@/lib/upgrade';

it('shows days left, due today, and days overdue from the deadline', () => {
  const asOf = '2026-12-02';
  expect(debtDeadlineStatus('2026-12-09', asOf)).toBe('7 days left');
  expect(debtDeadlineStatus('2026-12-03', asOf)).toBe('1 day left');
  expect(debtDeadlineStatus(asOf, asOf)).toBe('Due today');
  expect(debtDeadlineStatus('2026-11-30', asOf)).toBe('2 days overdue');
  expect(debtDeadlineStatus(undefined, asOf)).toBe('');
});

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
  it('keeps recorded payments while cleared and recalculates the balance when reopened', () => {
    const start = { debt: [{ ...d, bal: 800 }], exp: [{ debt: 1, amt: 200 }], inc: [] };
    const cleared = withDebtBalances(start, { ...start, debt: [{ ...start.debt[0], cleared: true }] });
    expect(cleared.debt[0]).toMatchObject({ cleared: true, orig: 1000, bal: 0 });
    expect(cleared.exp).toBe(start.exp);
    const reopened = withDebtBalances(cleared, { ...cleared, debt: [{ ...cleared.debt[0], cleared: false }] });
    expect(reopened.debt[0]).toMatchObject({ cleared: false, orig: 1000, bal: 800 });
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
