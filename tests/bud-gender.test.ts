import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { bulkChanges } from '@/components/BulkBudget';

it('a budget item asks which gender it is for, after Service / Goods, and can be changed in bulk', () => {
  const names = C.bud.f.map((x) => x.n);
  expect(names.indexOf('gender')).toBe(names.indexOf('kind') + 1);
  expect(C.bud.f.find((x) => x.n === 'gender')).toMatchObject({ t: 'select', o: ['Male', 'Female', 'Unisex', 'N/A', 'Other'], opt: true, filter: true });
  expect(bulkChanges({ gender: 'Unisex' })).toEqual({ gender: 'Unisex' });
});
