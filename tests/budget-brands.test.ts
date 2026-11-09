import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { budgetBrands } from '@/components/pages/finance';

it('a budget item asks a brand per version, gathered into Brands', () => {
  const pricing = C.bud.sections!.find(([t]) => t === '💰 Pricing')![1];
  expect(pricing).toEqual(expect.arrayContaining(['minBrand', 'curBrand', 'idealBrand']));
  expect(pricing.indexOf('minBrand')).toBe(pricing.indexOf('minName') + 1);
  expect(budgetBrands({ minBrand: 'Boat', curBrand: ' Sony ', idealBrand: 'Sony' })).toEqual(['Boat', 'Sony']);
  expect(budgetBrands({})).toEqual([]);
  // several per version
  expect(budgetBrands({ minBrand: ['Boat', 'Noise'], curBrand: ['Sony'], idealBrand: ['Sony', 'Bose'] })).toEqual(['Boat', 'Noise', 'Sony', 'Bose']);
  expect(['minBrand', 'curBrand', 'idealBrand'].map((n) => C.bud.f.find((f) => f.n === n)!.t)).toEqual(['chips', 'chips', 'chips']);
});
