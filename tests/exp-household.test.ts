import { expect, it } from 'vitest';
import { C, inScope } from '@/lib/config';

it('🏠 an expense can be Related to Household, on the personal side', () => {
  expect(C.exp.f.find((f) => f.n === 'share')!.o).toEqual(['Personal', 'Household', 'Group', 'Work']);
  expect(inScope(C.exp, { share: 'Household' }, 'life')).toBe(true);
  expect(inScope(C.exp, { share: 'Household' }, 'work')).toBe(false);
});
