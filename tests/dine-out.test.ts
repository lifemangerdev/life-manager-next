import { expect, it } from 'vitest';
import { dineOutMeal, mealAtTime } from '@/lib/dineOut';

it('🍽️ a Dine out expense is a Food logger meal with its date, time and what was eaten', async () => {
  const now = new Date('2026-11-20T21:30:00');
  const m = dineOutMeal({ id: 7, desc: 'Paneer tikka', cat: 'Diet › Dine out', date: '2026-11-19', time: '20:15', amt: 450, merch: 'Barbeque Nation' }, now);
  expect(m).toMatchObject({ date: '2026-11-19', time: '20:15', meal: 'Dinner', food: ['Paneer tikka'], source: 'Outside', fromExp: 7, madeBy: 'Barbeque Nation' });
  expect(dineOutMeal({ id: 10, desc: 'Bhujia', cat: 'Diet › Dine out', merch: 'Shop', brand: 'Haldiram' }, now)?.madeBy).toBe('Haldiram');
  const { C } = await import('@/lib/config');
  expect(C.meal.f.find((f: any) => f.n === 'madeBy')).toMatchObject({ l: 'Made by whom', opt: true });
  expect(mealAtTime('08:30')).toBe('Breakfast');
  expect(mealAtTime('13:00')).toBe('Lunch');
  expect(mealAtTime('17:00')).toBe('Afternoon ~ Evening mid');
  expect(dineOutMeal({ id: 8, desc: 'Rice', cat: 'Diet › Grocery' }, now)).toBeNull();
  expect(dineOutMeal({ id: 9, desc: 'Team lunch', cat: 'Diet › Dine out', share: 'Work' }, now)).toBeNull();
});
