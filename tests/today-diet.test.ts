// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
const other = day === 'Mon' ? 'Tue' : 'Mon';
const store: any = { S: { prof: {}, me: {}, mealPlan: { [day]: { breakfast: 'Poha\nTea', dinner: 'Dal' }, [other]: { lunch: 'Not today' } } }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Diet › Today shows today’s meals, in meal order, and only today’s (not the Meal planner)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Diet, MealPlanner } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(MealPlanner)); });
  expect(el.querySelector('.today-diet')).toBeNull();
  await act(async () => { root.render(h(Diet)); });
  const box = el.querySelector('.today-diet')!;
  expect(box).toBeTruthy();
  const rows = [...box.children].map((r) => [r.querySelector('dt')!.textContent, r.querySelector('dd')!.textContent]);
  expect(rows[0]).toEqual(['Early morning', '—']);
  // 🏋️ pre-workout, between early morning and breakfast
  expect(rows[1]).toEqual(['Pre-workout meal', '—']);
  expect(rows[2]).toEqual(['Breakfast', 'PohaTea']);
  expect(rows[5]).toEqual(['Dinner', 'Dal']);
  expect(box.textContent).not.toContain('Not today');
  store.S = { ...store.S, mealPlan: {} };
  await act(async () => { root.render(h(Diet)); });
  expect(el.textContent).toContain('Nothing planned for today yet');
  await act(async () => { root.unmount(); });
});
