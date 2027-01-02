// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Paneer', cat: 'Diet › Grocery', tags: [] },
    { id: 2, name: 'Besan', cat: 'Household › Staples', tags: ['food ingrediant'] },
    { id: 3, name: 'Ghee', cat: 'Household › Staples', pcatg: ['Food ingredient'] },
    { id: 4, name: 'Detergent', cat: 'Household › Cleaning', tags: ['home'] },
    { id: 5, name: 'Old sugar', cat: 'Diet › Grocery', tags: ['food ingredient'], arch: true },
  ],
  dish: [{ id: 9, name: 'Poha' }],
  meal: [],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('🏷️ a Budget tag or product category marking “food ingredient” makes it a dish and diet ingredient', async () => {
  const { C, dietBudgetItems } = await import('@/lib/config');
  const { isFoodBudget, hasFoodIngredientMark } = await import('@/lib/dishes');
  const bud = (k: string) => rows[k] || [];
  expect(hasFoodIngredientMark(rows.bud[1])).toBe(true); // “food ingrediant” spelling too
  expect(hasFoodIngredientMark(rows.bud[2])).toBe(true);
  expect(hasFoodIngredientMark(rows.bud[3])).toBe(false);
  expect([1, 2, 3].every((id) => isFoodBudget(rows.bud.find((b) => b.id === id)))).toBe(true);
  expect(isFoodBudget(rows.bud[4])).toBe(false);
  expect(dietBudgetItems(bud)).toEqual(['Paneer', 'Besan', 'Ghee']);
  const linkIf = C.dish.f.find((f) => f.n === 'ingr')!.linkIf!;
  expect(linkIf(rows.bud[1], bud)).toBe(true);
  expect(linkIf(rows.bud[2], bud)).toBe(true);
  expect(linkIf(rows.bud[3], bud)).toBe(false);
});

it('🧺 Diet › Ingredient list shows Budget items tagged “food ingrediant” alongside Grocery items', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  expect(el.textContent).toContain('🧺 Grocery ingredients');
  const names = [...el.querySelectorAll('.diet-ingredient-heading > span:first-child')].map((x) => x.textContent);
  expect(names).toEqual(expect.arrayContaining(['Paneer', 'Besan', 'Ghee']));
  expect(names).not.toContain('Detergent');
  expect(names).not.toContain('Old sugar');
  el.remove();
});
