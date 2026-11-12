import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { desigsOf, findPayBudget } from '@/components/pages/people';

it('💼 a contact can have several designations, and old single ones still read', () => {
  expect(C.con.f.find((f) => f.n === 'desig')!.t).toBe('chips');
  expect(desigsOf({ desig: ['Chef', ' Manager ', 'Chef', ''] })).toEqual(['Chef', 'Manager']);
  expect(desigsOf({ desig: 'Chef' })).toEqual(['Chef']);
  expect(desigsOf({})).toEqual([]);
  // the budget item uses the first designation
  expect(findPayBudget([{ id: 1, name: 'Chef' }], { name: 'Asha', desig: ['Chef', 'Manager'] })?.id).toBe(1);
});
