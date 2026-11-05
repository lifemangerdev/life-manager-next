import { expect, it } from 'vitest';
import { cashFlow, incHead, profitAndLoss } from '@/lib/accounts';
import { C } from '@/lib/config';

it('a refund given comes off revenue, a refund received off running costs', () => {
  const exps = [{ id: 1, date: '2026-11-01', amt: 1000, cat: 'Rent' }, { id: 2, date: '2026-11-02', amt: 300, acct: 'Refund given' }];
  const incs = [{ id: 1, date: '2026-11-01', amt: 5000, type: 'Earning' }, { id: 2, date: '2026-11-03', amt: 200, type: 'Refund' }];
  expect(incHead(incs[1])).toBe('Refund received');
  const pl = profitAndLoss(exps, incs, () => null);
  expect([pl.sales, pl.refundsGiven, pl.revenue, pl.refundsIn, pl.opex, pl.net]).toEqual([5000, 300, 4700, 200, 800, 3900]);
  expect(cashFlow(exps, incs, () => null).operating).toBe(3900);
  expect(C.inc.f.find((f) => f.n === 'type')!.o).toContain('Refund');
});
