// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { basePrice, dishCost, mealCost } from '@/lib/dishes';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const buds = [
  { id: 1, name: 'Rice', cat: 'Diet › Grocery', cur: 120, baseQty: 1000, baseUnit: 'g' },
  { id: 2, name: 'Dal', cat: 'Diet', ideal: 160, baseQty: 1000, baseUnit: 'g' },
  { id: 3, name: 'Ghee', cat: 'Diet', baseUnit: 'ml' },
];
const dishes = [{ id: 9, name: 'Dal rice', ingr: ['bud:1@200', 'bud:2@100'] }, { id: 8, name: 'Tadka', ingr: ['bud:3@10', 'bud:2@50'] }];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'bud' ? buds : k === 'dish' ? dishes : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('costs a dish from how much of each ingredient and its budget price', () => {
  expect(basePrice(buds[0])).toBe(0.12);
  expect(dishCost(dishes[0], buds)).toEqual({ cost: 40, missing: [] });
  expect(dishCost(dishes[1], buds)).toEqual({ cost: 8, missing: ['Ghee'] });
  expect(dishCost({ ingr: ['bud:1'] }, buds).missing).toEqual(['Rice']);
  expect(mealCost({ food: ['Dal rice', 'Tadka', 'Salad'] }, dishes, buds)).toEqual({ cost: 48, missing: ['Ghee'] });
});

it('asks how much of each ingredient, in its base unit, and keeps it with the link', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Dishes } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Dishes)); });
  await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => /Table/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(el.textContent).toContain('₹40');
  expect(el.textContent).toContain('~ ₹8');
  expect(el.textContent).toContain('Rice · 200 g');
  await act(async () => { ([...el.querySelectorAll('button[title="Edit"]')][0] as HTMLElement).click(); });
  const amt = el.querySelector('[aria-label="How much Rice (g)"]') as HTMLInputElement;
  expect(amt.value).toBe('200');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(amt, '250'); amt.dispatchEvent(new Event('input', { bubbles: true })); });
  expect([...el.querySelectorAll('input[type="hidden"][name="ingr"]')].map((x) => (x as HTMLInputElement).value)).toEqual(['bud:1@250', 'bud:2@100']);
  await act(async () => { root.unmount(); });
});
