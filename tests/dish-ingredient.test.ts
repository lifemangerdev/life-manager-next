import { expect, it } from 'vitest';
import { ingrFromDish, newIngrFromDish, perServing } from '@/lib/dishes';

it('🧺 a dish that is an ingredient also: a Grocery ingredient per 1 serving with its macros (0 / empty stay empty)', () => {
  const d = { id: 7, name: 'Homemade paneer', cal: 265, pro: 18, carb: 0, fat: 21, fib: '' };
  const b = newIngrFromDish(d, 99, 'now');
  expect(b).toMatchObject({ id: 99, name: 'Homemade paneer', cat: 'Diet › Grocery', share: 'Personal', baseUnit: 'serving', nPer: 1, nCal: 265, nPro: 18, nCarb: '', nFat: 21, nFib: '', fromDish: 7 });
  expect(perServing(b)).toBe(true);
});

it('🔁 a linked ingredient follows the dish: its name always, its macros only while it counts per serving', () => {
  const d = { id: 7, name: 'Paneer (home)', cal: 300, pro: 20 };
  expect(ingrFromDish(d, { baseUnit: 'serving', nPer: 1 })).toMatchObject({ name: 'Paneer (home)', nCal: 300, nPro: 20 });
  expect(ingrFromDish(d, { baseUnit: 'g', nPer: 100, nCal: 265 })).toEqual({ name: 'Paneer (home)' });
});
