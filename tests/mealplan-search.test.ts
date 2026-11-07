// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const setKey = vi.fn();
const rows: Record<string, any[]> = { dish: [{ id: 1, name: 'Poha', cuisine: 'Indian' }, { id: 2, name: 'Pasta', cuisine: 'Italian' }, { id: 3, name: 'Upma', cuisine: 'South Indian' }] };
const store: any = { S: { prof: {}, mealPlan: { Mon: { breakfast: 'Poha' } } }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the meal plan adds a dish by searching for it', async () => {
  const { MealPlanner } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(MealPlanner)); });
  const box = el.querySelector('input[aria-label="Add a dish to Monday Breakfast"]') as HTMLInputElement;
  expect(box).toBeTruthy();
  const setIn = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { box.focus(); box.dispatchEvent(new FocusEvent('focus')); setIn.call(box, 'pa'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  const opts = [...box.parentElement!.querySelectorAll('.sug-list li')].map((li) => li.textContent || '');
  expect(opts.some((t) => t.includes('Pasta'))).toBe(true);
  expect(opts.some((t) => t.includes('Upma'))).toBe(false);
  // Poha is already in Monday's breakfast, so it isn't offered there
  await act(async () => { setIn.call(box, 'po'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect([...box.parentElement!.querySelectorAll('.sug-list li')].some((li) => /Poha/.test(li.textContent || ''))).toBe(false);
});
