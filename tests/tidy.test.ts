import { expect, it } from 'vitest';
import { tidyData } from '@/lib/tidy';

it('takes the old link tags off schedule sub-activities, and turns vendor pins into ⭐ preferred', () => {
  const sch = [{ id: 1, title: 'Morning', sub: [{ t: 'Brush', m: 3, ln: 'L1', d: true }, { t: 'Bath' }] }, { id: 2, title: 'Lunch', sub: [{ t: 'Eat' }] }];
  const ven = [{ id: 1, name: 'Zepto', pin: true }, { id: 2, name: 'Croma', pin: false }, { id: 3, name: 'Amazon', pin: true, pref: false }, { id: 4, name: 'Local' }];
  const out = tidyData({ sch, schi: [], ven });
  expect(out.sch[0].sub).toEqual([{ t: 'Brush', m: 3, d: true }, { t: 'Bath' }]);
  expect(out.sch[1]).toBe(sch[1]); // untouched rows stay as they were
  expect(out.schi).toBeUndefined();
  expect(out.ven).toEqual([{ id: 1, name: 'Zepto', pref: true }, { id: 2, name: 'Croma' }, { id: 3, name: 'Amazon', pref: false }, ven[3]]);
  // tidy already: nothing to save
  expect(tidyData({ sch: out.sch, schi: [], ven: out.ven })).toEqual({});
});
