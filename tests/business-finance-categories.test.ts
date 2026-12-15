import { expect, it } from 'vitest';
import { BIZ_CATS_KEY, bizCatList, C } from '@/lib/config';

const rows: Record<string, any[]> = {
  bcat: [
    { id: 1, name: 'Supplies', subs: ['Shared'], scope: '' },
    { id: 2, name: 'Supplies', subs: ['Local'], scope: 'biz-1' },
    { id: 3, name: 'Food', subs: [], scope: 'biz-1' },
    { id: 4, name: 'Office', subs: [], scope: 'wk:2' },
  ],
  fcat: [{ id: 1, name: 'Personal', subs: ['Bills'] }],
  wcat: [],
  biz: [{ id: 'biz-1', name: 'Business One' }],
  wk: [{ id: 2, company: 'Job Two' }],
};
const list = (key: string) => rows[key] || [];
const optionsFor = (collection: string, fieldName: string, values: FormData) => C[collection].f.find((field) => field.n === fieldName)!.formOpts!(list, values);
const labels = (opts: any[]) => opts.flatMap((opt) => typeof opt === 'string' ? [opt] : [opt.g, ...opt.o.map((sub: string) => `${opt.g} › ${sub}`)]);

it('keeps shared categories available and filters scoped business/job categories', () => {
  expect(bizCatList(list, []).map((category) => category.name)).toEqual(['Supplies']);
  expect(bizCatList(list, ['biz-1']).map((category) => category.name)).toEqual(['Supplies', 'Food']);
  expect(bizCatList(list, ['biz-1']).find((category) => category.name === 'Supplies')?.subs).toEqual(['Shared', 'Local']);
  expect(bizCatList(list, ['wk:2']).map((category) => category.name)).toEqual(['Supplies', 'Office']);
  expect(bizCatList(list).map((category) => category.name)).toEqual(['Supplies', 'Food', 'Office']);
});

it('uses the selected business or job in expense, budget and vendor category choices', () => {
  const form = (share: string, scope: string) => {
    const values = new FormData();
    values.append('share', share);
    values.append('biz', scope);
    return values;
  };
  expect(labels(optionsFor('exp', 'cat', form('Work', 'biz-1')))).toEqual(['Supplies', 'Supplies › Shared', 'Supplies › Local', 'Food']);
  expect(labels(optionsFor('bud', 'cat', form('Work', 'biz-1')))).toEqual(['Supplies', 'Supplies › Shared', 'Supplies › Local', 'Food']);
  expect(labels(optionsFor('bud', 'catWork', form('Both', 'wk:2')))).toEqual(['Supplies', 'Supplies › Shared', 'Office']);
  expect(labels(optionsFor('bud', 'cat', form('Both', 'wk:2')))).toEqual(['Personal', 'Personal › Bills']);
  expect(labels(optionsFor('ven', 'vcat', form('Work', 'wk:2')))).toContain('Office');
  expect(labels(optionsFor('ven', 'vcat', form('Work', 'wk:2')))).not.toContain('Food');
  expect(C[BIZ_CATS_KEY].uniqueIn).toBe('scope');
});
