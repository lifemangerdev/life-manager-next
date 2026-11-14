import { expect, it } from 'vitest';
import { dishMacros } from '@/lib/dishes';
import { C } from '@/lib/config';
import { fieldApplies } from '@/components/Crud';
import { MEAL_SLOTS } from '@/lib/meals';

const buds = [
  { id: 1, name: 'Paneer', cat: 'Diet › Dairy', nPer: 100, nCal: 265, nPro: 18, nCarb: 1.2, nFat: 21 },
  { id: 2, name: 'Egg', cat: 'Diet › Protein', nPer: 1, nCal: 78, nPro: 6.3, nFat: 5.3 },
  { id: 3, name: 'Salt', cat: 'Diet › Spices' },
];

it("a dish's macros come from its ingredients' nutrition × the amount used", () => {
  expect(dishMacros({ ingr: ['bud:1@200', 'bud:2@2', 'bud:3@5'] }, buds)).toEqual({ cal: 686, pro: 48.6, carb: 2.4, fat: 52.6, fib: 0 });
  expect(dishMacros({ ingr: ['bud:3@5'] }, buds)).toBeNull();
  expect(dishMacros({ ingr: ['bud:1'] }, buds)).toBeNull(); // no amount
});

it('food budget items ask their nutrition (per so many base units); other items don’t', () => {
  const f = C.bud.f.find((x) => x.n === 'nCal')!;
  expect(fieldApplies(f, { cat: 'Diet › Dairy' })).toBe(true);
  expect(fieldApplies(f, { cat: 'Groceries' })).toBe(true);
  expect(fieldApplies(f, { cat: 'Electronics' })).toBe(false);
  expect(C.bud.sections![1][1]).toEqual(expect.arrayContaining(['§ 🥗 Nutrition', 'nPer', 'nCal', 'nPro', 'nCarb', 'nFat', 'nFib']));
});

it('the meal planner has a post-workout meal, right after the pre-workout one', () => {
  const keys = MEAL_SLOTS.map(([k]) => k);
  expect(keys.indexOf('post')).toBe(keys.indexOf('pre') + 1);
  expect(MEAL_SLOTS.find(([k]) => k === 'post')![1]).toBe('Post-workout meal');
});
