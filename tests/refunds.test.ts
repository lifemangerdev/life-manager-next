import { expect, it } from 'vitest';
import { cashFlow, incHead, profitAndLoss } from '@/lib/accounts';
import { C, EXP_HEADS } from '@/lib/config';
import { bankMove } from '@/lib/bankflow';
import { moneyOut } from '@/lib/moneyout';

it('a refund given (Money Out) comes off revenue, a refund received off running costs', () => {
  const exps = [{ id: 1, date: '2026-11-01', amt: 1000, cat: 'Rent' }];
  const incs = [{ id: 1, date: '2026-11-01', amt: 5000, type: 'Earning' }, { id: 2, date: '2026-11-03', amt: 200, type: 'Refund' }];
  const rfds = [{ id: 1, date: '2026-11-02', amt: 300, bank: 1 }];
  expect(incHead(incs[1])).toBe('Refund received');
  const pl = profitAndLoss(exps, incs, () => null, '', '', (e) => e.cat, rfds);
  expect([pl.sales, pl.refundsGiven, pl.revenue, pl.refundsIn, pl.opex, pl.net]).toEqual([5000, 300, 4700, 200, 800, 3900]);
  expect(cashFlow(exps, incs, () => null, '', '', rfds).operating).toBe(3900);
  expect(C.inc.f.find((f) => f.n === 'type')!.o).toContain('Refund');
  // a refund isn't an expense
  expect(EXP_HEADS).not.toContain('Refund given');
  expect(bankMove('rfd', rfds[0])).toEqual(['1', -300]);
  expect(moneyOut({ exp: [], rfd: rfds, debt: [], inv: [], con: [] }, () => null).map((r) => [r.kind, r.amt])).toEqual([['Refund given', 300]]);
});

it('the overview and earning goal take refunds given off earnings', async () => {
  const src = (await import('fs')).readFileSync('components/pages/finance.tsx', 'utf8');
  expect(src).toMatch(/r\.type === 'Earning'\) - refunds;/);
  expect(src).toMatch(/sumOf\(refunds, 'amt'/);
});
