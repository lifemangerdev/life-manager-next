// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const data: Record<string, any[]> = {
  meal: [
    { id: 1, date: t, meal: 'Breakfast', food: ['Poha'], source: 'Homemade', health: '🟢 Healthy', cal: 300, pro: 8 },
    { id: 2, date: t, meal: 'Lunch', food: ['Dal', 'Rice'], source: 'Homemade', cal: 600, pro: 20 },
    { id: 3, date: t, meal: 'Dinner', food: ['Pizza'], source: 'Outside', health: '🔴 Unhealthy', cal: 1400, pro: 30 },
    { id: 4, date: '2000-01-01', meal: 'Lunch', food: ['Old'], source: 'Outside', health: '🟢 Healthy', cal: 500 },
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
  expect(txt).toContain('Healthy vs Unhealthy');
  expect(el.querySelector('[aria-label="Healthy: 1, 33%"]')).not.toBeNull();
  expect(el.querySelector('[aria-label="Unhealthy: 1, 33%"]')).not.toBeNull();
  expect(el.querySelector('[aria-label="Unclassified: 1, 33%"]')).not.toBeNull();
  expect(txt).not.toContain('Old'); // outside this month
  // over the 2,000 kcal goal: drawn red
  expect((el.querySelector('.food-days .hb-track i') as HTMLElement).style.background).toBe('var(--rd)');
  // All time takes the old meal in
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === 'All time') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Meals logged4');
  expect(el.querySelector('[aria-label="Healthy: 2, 50%"]')).not.toBeNull();
});

it('filters calendar weeks and months at their boundaries', async () => {
  const { FoodAnalytics } = await import('@/components/pages/health');
  const previousMeals = data.meal;
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 0, 2, 12));
  localStorage.setItem('lifemgr-food-an', '90');
  data.meal = [
    ['2025-12-01', 'December first'],
    ['2025-12-21', 'Sunday lunch'],
    ['2025-12-22', 'Monday lunch'],
    ['2025-12-28', 'Sunday soup'],
    ['2025-12-29', 'Monday soup'],
    ['2026-01-01', 'January first'],
    ['2026-01-03', 'Future meal'],
  ].map(([date, food], id) => ({ id, date, food: [food] }));
  try {
    await act(async () => { root.render(h(FoodAnalytics)); });
    const options = [...el.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    expect(options.map((option) => option.textContent)).toEqual([
      'This week', 'Last week', 'This month', 'Last month', 'Last year', 'All time',
    ]);
    expect(options[2].getAttribute('aria-checked')).toBe('true');
    expect(el.textContent).toContain('Meals logged1');

    await act(async () => { options[0].click(); });
    expect(el.textContent).toContain('Meals logged2');
    expect(el.textContent).toContain('Monday soup');
    expect(el.textContent).not.toContain('Future meal');

    await act(async () => { options[1].click(); });
    expect(el.textContent).toContain('Meals logged2');
    expect(el.textContent).toContain('Monday lunch');
    expect(el.textContent).toContain('Sunday soup');

    await act(async () => { options[3].click(); });
    expect(el.textContent).toContain('Meals logged5');
    expect(el.textContent).toContain('December first');
    expect(el.textContent).not.toContain('January first');
  } finally {
    await act(async () => { root.unmount(); });
    el.remove();
    data.meal = previousMeals;
    localStorage.removeItem('lifemgr-food-an');
    vi.useRealTimers();
  }
});
