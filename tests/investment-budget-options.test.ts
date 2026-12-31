import { expect, it } from 'vitest';
import { C, INV_TYPES } from '@/lib/config';

it('offers the same 9 INV_TYPES options in the Investments Types dropdown (no budget items mixed in)', () => {
  const type = C.inv.f.find((field) => field.n === 'type');
  expect(INV_TYPES).toEqual([
    'Stocks', 'Bonds', 'Mutual fund', 'Gold', 'Silver',
    'Cryptocurrency', 'Business', 'Real estate', 'Other',
  ]);
  expect(type?.o).toEqual(INV_TYPES);
  expect(type?.opts).toBeUndefined();
  expect(type?.filter).toBe(true);
});
