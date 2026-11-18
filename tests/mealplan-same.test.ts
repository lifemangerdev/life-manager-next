// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const dishes = ['Palak Paneer', 'Roti', 'Dal'].map((name, i) => ({ id: i + 1, name }));
const S: any = { prof: {}, me: {}, mealPlan: { Mon: { lunch: 'Palak Paneer\nAND\nRoti' }, Tue: { dinner: 'Dal' } } };
const setKey = vi.fn((k: string, v: any) => { S[k] = v; });
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: (k: string) => (k === 'dish' ? dishes : []), add() {}, del() {}, patch() {}, setKey, replaceAll() {}, vault: 'off' }) }));

it('⧉ Meal planner: Dinner can take “Same as lunch”, Lunch “Same as dinner” (that day)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { MealPlanner } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(MealPlanner)); });
  const btns = [...el.querySelectorAll('button.mp-same')].map((b) => b.textContent);
  // table order: Monday's dinner (← its lunch), then Tuesday's lunch (← its dinner)
  expect(btns).toEqual(['⧉ Same as lunch', '⧉ Same as dinner']);
  await act(async () => { (el.querySelector('button.mp-same') as HTMLButtonElement).click(); });
  expect(setKey).toHaveBeenLastCalledWith('mealPlan', expect.objectContaining({ Mon: expect.objectContaining({ dinner: 'Palak Paneer\nAND\nRoti' }) }));
});
