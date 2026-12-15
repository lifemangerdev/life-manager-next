import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('offers Budget items marked Investment in the Investments Type dropdown', () => {
  const type = C.inv.f.find((field) => field.n === 'type');
  const list = (key: string) => key === 'bud' ? [
    { id: 1, name: 'Index fund', budgetType: 'Investment' },
    { id: 2, name: 'Index fund', budgetType: 'Investment' },
    { id: 3, name: 'Rent', budgetType: 'Expense' },
    { id: 4, name: '   ', budgetType: 'Investment' },
  ] : [];
  const options = type?.opts?.(list) || [];

  expect(options).toContain('Stocks');
  expect(options).toContain('Mutual Fund');
  expect(options).toContainEqual({ g: '🎯 Investment budget items', o: ['Index fund'] });
  expect(options.flatMap((option: any) => typeof option === 'string' ? [option] : option.o)).not.toContain('Rent');
});
