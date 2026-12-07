// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mealTimeFromTracker } from '@/lib/meals';
import { fmtTime, today } from '@/lib/util';

const T = today();
const tt = [
  { id: 1, date: T, task: 'Eating dinner', start: '20:40', end: '21:00' },
  { id: 2, date: T, task: 'Lunch with team', start: '13:05', end: '13:40' },
  { id: 3, date: '2020-01-01', task: 'Dinner', start: '19:00' },
];

it('⏱️ a meal’s time comes from that day’s Time Tracker entry named for it', () => {
  expect(mealTimeFromTracker(tt, null, T, 'Dinner')).toBe('20:40');
  expect(mealTimeFromTracker(tt, null, T, 'Lunch')).toBe('13:05');
  expect(mealTimeFromTracker(tt, null, T, 'Breakfast')).toBe('');
  const start = new Date(); start.setHours(8, 15, 0, 0);
  expect(mealTimeFromTracker(tt, { task: 'Breakfast', start: start.toISOString() }, T, 'Breakfast')).toBe('08:15');
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: { dayHorizon: ['04:00', '08:00', '12:00', '16:00', '21:00', '00:00'] }, me: {} }, list: (k: string) => (k === 'tt' ? tt : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🍽️ picking Dinner in the Food logger fills its time from the Time Tracker', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { FoodLogger } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(FoodLogger)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const form = document.querySelector('form') as HTMLFormElement;
  const meal = form.querySelector('select[name="meal"]') as HTMLSelectElement;
  expect([...meal.options].map((option) => option.value)).toEqual(expect.arrayContaining(['Morning', 'Afternoon', 'Evening', 'Night', 'Late night']));
  expect([...meal.options].find((option) => option.value === 'Morning')?.textContent).toContain(fmtTime('08:00'));
  await act(async () => { meal.value = 'Dinner'; meal.dispatchEvent(new Event('change', { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  expect((form.querySelector('input[name="time"]') as HTMLInputElement).value).toBe('20:40');
});
