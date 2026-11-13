// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bud: [{ id: 1, name: 'Paneer', cat: 'Diet › Grocery' }, { id: 2, name: 'Oats', area: 'Diet' }, { id: 3, name: 'Shampoo', cat: 'Grooming' }, { id: 4, name: 'Old ghee', cat: 'Diet', arch: true }],
  dish: [{ id: 9, name: 'Poha' }], meal: [],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('🥗 the food logger asks “Meal or ingredients” and offers Diet budget items as well as dishes', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { C, dietBudgetItems } = await import('@/lib/config');
  expect(C.meal.f.find((f) => f.n === 'food')!.l).toBe('Meal or ingredients');
  expect(dietBudgetItems((k) => rows[k] || [])).toEqual(['Paneer', 'Oats']);
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'meal', editable: true })); });
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /Add/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(document.querySelector('[data-f="food"]')!.textContent).toContain('Meal or ingredients');
  const box = document.querySelector('[data-f="food"] input:not([type="hidden"])') as HTMLInputElement;
  await act(async () => { box.focus(); box.click(); });
  const opts = [...document.querySelectorAll('[data-f="food"] [role="option"]')].map((o) => o.textContent || '');
  expect(opts.find((t) => t.startsWith('Paneer'))).toContain('Diet budget item');
  expect(opts.some((t) => t.startsWith('Oats'))).toBe(true);
  expect(opts.some((t) => t.startsWith('Poha'))).toBe(true);
  expect(opts.some((t) => /Shampoo|Old ghee/.test(t))).toBe(false);
});
