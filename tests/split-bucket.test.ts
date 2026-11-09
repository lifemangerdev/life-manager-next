import { expect, it } from 'vitest';
import { splitBucket } from '@/components/pages/finance';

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
