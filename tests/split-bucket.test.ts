import { expect, it } from 'vitest';
import { splitBucket } from '@/components/pages/finance';
import { C } from '@/lib/config';

it('an expense goes to investment, giving or saving by its head, category or name, else by Need / Want', () => {
  expect(splitBucket({ acct: 'Investment made', desc: 'Something' }, [])).toBe('invest');
  expect(splitBucket({ desc: 'Monthly SIP' }, [])).toBe('invest');
  expect(splitBucket({ cat: 'Charity', desc: 'Temple' }, [])).toBe('give');
  expect(splitBucket({ desc: 'Birthday gift for Ravi', nw: 'Want' }, [])).toBe('give');
  expect(splitBucket({ desc: 'RD deposit' }, [])).toBe('save');
  expect(splitBucket({ desc: 'Groceries', nw: 'Need' }, [])).toBe('needs');
  expect(splitBucket({ desc: 'Movie', nw: 'Want' }, [])).toBe('wants');
  expect(splitBucket({ desc: 'Shares of pizza', nw: 'Want' }, [])).toBe('wants');
  expect(splitBucket({ desc: 'Something' }, [])).toBe('');
});

it('uses a linked budget type to classify expenses in the spending split', () => {
  expect(C.bud.f.find((field) => field.n === 'budgetType')).toMatchObject({
    l: 'Budget type',
    o: ['Expense', 'Investment', 'Saving', 'Giving (Donations)'],
    default: 'Expense',
  });
  expect(splitBucket({ bud: '1', nw: 'Need' }, [{ id: 1, budgetType: 'Investment' }])).toBe('invest');
  expect(splitBucket({ bud: '2' }, [{ id: 2, budgetType: 'Saving' }])).toBe('save');
  expect(splitBucket({ bud: '3' }, [{ id: 3, budgetType: 'Giving (Donations)' }])).toBe('give');
  expect(splitBucket({ bud: '4', nw: 'Want', desc: 'Monthly SIP' }, [{ id: 4, budgetType: 'Expense' }])).toBe('wants');
});
