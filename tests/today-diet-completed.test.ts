// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { today, todayName } from '@/lib/util';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let meals: any[] = [];
const add = vi.fn((k: string, row: any) => { if (k === 'meal') meals.push(row); });
const del = vi.fn((k: string, id: any) => { if (k === 'meal') meals = meals.filter((m) => m.id !== id); });
const store: any = { S: { prof: {} }, list: (k: string) => k === 'meal' ? meals : k === 'dish' ? [{ id: 1, name: 'Poha', cal: 250, pro: 5 }] : [], add, del, readOnly: false, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
afterEach(() => { vi.useRealTimers(); meals = []; add.mockClear(); del.mockClear(); store.readOnly = false; });
async function mount() {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 10, 16, 9, 24));
  store.S.mealPlan = { [todayName()]: { breakfast: 'Poha\nTea', dinner: 'Poha' } };
  const { TodaysDiet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  const render = async () => { await act(async () => root.render(h(TodaysDiet))); };
  await render();
  return { el, render, close: async () => { await act(async () => root.unmount()); el.remove(); } };
}
it('logs the checked dish with today, the current time, meal type and nutrition; unchecking undoes its own log', async () => {
  const view = await mount();
  const checkbox = () => view.el.querySelector('[aria-label="Completed Poha for Breakfast"]') as HTMLInputElement;
  expect(checkbox().checked).toBe(false);
  await act(async () => checkbox().click()); await view.render();
  expect(meals).toHaveLength(1);
  expect(meals[0]).toMatchObject({ date: today(), time: '09:24', meal: 'Breakfast', food: ['Poha'], cal: 250, pro: 5 });
  expect(checkbox().checked).toBe(true);
  expect((view.el.querySelector('[aria-label="Completed Poha for Dinner"]') as HTMLInputElement).checked).toBe(false);
  await act(async () => checkbox().click()); await view.render();
  expect(meals).toHaveLength(0); expect(checkbox().checked).toBe(false);
  await view.close();
});
it('recognizes an existing manual entry without duplicating or removing it', async () => {
  const view = await mount();
  meals.push({ id: 77, date: today(), time: '08:00', meal: 'Breakfast', food: ['Poha', 'Tea'] }); await view.render();
  const checkbox = view.el.querySelector('[aria-label="Completed Poha for Breakfast"]') as HTMLInputElement;
  expect(checkbox.checked).toBe(true); expect(checkbox.disabled).toBe(true);
  await act(async () => checkbox.click());
  expect(meals).toHaveLength(1); expect(add).not.toHaveBeenCalled(); expect(del).not.toHaveBeenCalled();
  await view.close();
});
it('uses only today’s log and disables completion in read-only mode', async () => {
  const view = await mount();
  meals.push({ id: 77, date: '2026-11-15', meal: 'Breakfast', food: ['Poha'] }); store.readOnly = true; await view.render();
  const checkbox = view.el.querySelector('[aria-label="Completed Poha for Breakfast"]') as HTMLInputElement;
  expect(checkbox.checked).toBe(false); expect(checkbox.disabled).toBe(true);
  await view.close();
});
