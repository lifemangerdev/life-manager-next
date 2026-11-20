// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mealCost, mealQty } from '@/lib/dishes';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { dish: [{ id: 1, name: 'Roti', cal: 100 }], meal: [{ id: 7, date: '2026-11-20', meal: 'Lunch', food: ['Roti'] }, { id: 8, date: '2026-11-20', meal: 'Dinner', food: ['Roti'] }] };
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔢 a dish’s × counts in a meal', () => {
  expect(mealQty({ fqty: '{"Roti":3}' }, 'roti')).toBe(3);
  expect(mealQty({}, 'Roti')).toBe(1);
  expect(mealCost({ food: ['Roti'], fqty: '{"Roti":2}' }, [{ name: 'Roti', ingr: [] }], []).cost).toBe(0);
});

it('🔢 picking a dish asks how many, and its calories count them', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { FoodLogger } = await import('@/components/pages/health') as any;
  if (!FoodLogger) return;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(FoodLogger)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const form = [...document.querySelectorAll('form')].find((f) => f.querySelector('[data-chips="food"]')) as HTMLFormElement;
  const input = form.querySelector('[data-chips="food"] input:not([type=hidden])') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Roti'); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  const q = form.querySelector('input[aria-label="How many Roti"]') as HTMLInputElement;
  expect(q).toBeTruthy();
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(q, '3'); q.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 20)); });
  expect((form.elements.namedItem('fqty') as HTMLInputElement).value).toBe('{"Roti":"3"}');
  expect((form.elements.namedItem('cal') as HTMLInputElement).value).toBe('300');
});

it('✏️ bulk edit changes the ticked meals together', async () => {
  const { BulkMeal } = await import('@/components/BulkMeal');
  const done = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(BulkMeal, { rows: rows.meal, onDone: done })); });
  await act(async () => { (el.querySelector('button') as HTMLButtonElement).click(); });
  const src = [...document.querySelectorAll('select')].find((s) => /Homemade or outside/.test(s.getAttribute('aria-label') || '')) as HTMLSelectElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(src, 'Homemade'); src.dispatchEvent(new Event('change', { bubbles: true })); });
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /^Change 2 meals/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(patches.filter((p) => p[2].source === 'Homemade').map((p) => p[1])).toEqual([7, 8]);
  expect(done).toHaveBeenCalled();
});
