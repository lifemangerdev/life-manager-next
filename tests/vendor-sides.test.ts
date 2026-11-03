import { expect, it } from 'vitest';
import { vendorNames, vendorSync } from '@/lib/vendorsides';

it('a name used only on a business’s expenses is that business’s vendor', () => {
  const { adds, patches } = vendorSync([], [{ merch: 'Blinkit', share: 'Work', biz: ['7'], cat: 'Grocery' }]);
  expect(adds).toEqual([{ name: 'Blinkit', share: 'Work', biz: ['7'], vcat: 'Grocery' }]);
  expect(patches).toEqual([]);
});

it('a vendor made personal by mistake is widened to work too, with its businesses, never narrowed', () => {
  const blinkit = { id: 1, name: 'blinkit', share: 'Personal' };
  const { adds, patches } = vendorSync([blinkit], [{ merch: 'Blinkit', share: 'Work', biz: ['7'] }]);
  expect(adds).toEqual([]);
  expect(patches).toEqual([[blinkit, { share: 'Both', biz: ['7'] }]]);
  const both = { id: 2, name: 'Zepto', share: 'Both', biz: ['7'] };
  expect(vendorSync([both], [{ merch: 'Zepto', share: 'Personal' }]).patches).toEqual([]);
  // no vendor field set means personal
  expect(vendorSync([{ id: 3, name: 'Amul' }], [{ brand: 'Amul', share: 'Personal' }]).patches).toEqual([]);
});

it('brands count, budgets count, and people are left out', () => {
  expect(vendorNames({ brand: 'Colgate', merch: 'Blinkit' })).toEqual(['Colgate', 'Blinkit']);
  expect(vendorNames({ brands: ['Amul'], merch: ['Zepto', 'Zepto'] })).toEqual(['Amul', 'Zepto']);
  const { adds } = vendorSync([], [{ merch: 'Asha', share: 'Personal' }, { brands: ['Amul'], merch: ['Zepto'], share: 'Both', biz: ['7'] }], (n) => n === 'Asha');
  expect(adds.map((a) => [a.name, a.share])).toEqual([['Amul', 'Both'], ['Zepto', 'Both']]);
});
