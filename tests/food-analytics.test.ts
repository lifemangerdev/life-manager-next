// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const data: Record<string, any[]> = {
  meal: [
    { id: 1, date: t, meal: 'Breakfast', food: ['Poha'], source: 'Homemade', cal: 300, pro: 8 },
    { id: 2, date: t, meal: 'Lunch', food: ['Dal', 'Rice'], source: 'Homemade', cal: 600, pro: 20 },
    { id: 3, date: t, meal: 'Dinner', food: ['Pizza'], source: 'Outside', cal: 1400, pro: 30 },
    { id: 4, date: '2000-01-01', meal: 'Lunch', food: ['Old'], source: 'Outside', cal: 500 },
  ],
};
const store: any = { S: { calGoal: 2000 }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Food logger analytics: totals for the period, meal times, homemade vs outside, most eaten, calories by day', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { FoodAnalytics } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(FoodAnalytics)); });
  const txt = el.textContent || '';
  expect(txt).toContain('Meals logged3');
  expect(txt).toContain('2,300 kcal');
  expect(txt).toContain('67%'); // 2 of 3 homemade
  expect(txt).toContain('🍽️ Meals by meal time');
  expect(txt).toContain('🥗 What you eat most');
  expect(txt).toContain('Pizza');
  expect(txt).not.toContain('Old'); // outside the last 30 days
  // over the 2,000 kcal goal: drawn red
  expect((el.querySelector('.food-days .hb-track i') as HTMLElement).style.background).toBe('var(--rd)');
  // All time takes the old meal in
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === 'All time') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Meals logged4');
});
