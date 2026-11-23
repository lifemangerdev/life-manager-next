// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const meal = { id: 1, date: '2026-11-10', meal: 'Breakfast', time: '08:00', food: ['Poha'], health: '🟢 Healthy' };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'meal' ? [meal] : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🥗 Food logger table: 🕒 Time is the last column', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-meal', 'table');
  const { FoodLogger } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(FoodLogger)); });
  const heads = [...el.querySelectorAll('table thead tr:first-child th')].map((t) => (t.textContent || '').trim()).filter(Boolean);
  // last of the meal's columns (only the table's own 📝 Added / edited comes after)
  expect(heads.slice(-2)).toEqual(['Time', 'Added / edited']);
  expect(heads.filter((x) => /Time/.test(x)).length).toBe(1);
});
