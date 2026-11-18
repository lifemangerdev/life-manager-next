// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const meal = { id: 1, date: '2026-11-10', meal: 'Breakfast', time: '08:00', food: ['Poha'] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'meal' ? [meal] : []), add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🍽️ Food logger: ⧉ Duplicate logs the same meal again, today', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-meal', 'table');
  const mod: any = await import('@/components/pages/health');
  const Food = mod.FoodLogger || mod.Meals || mod.FoodLog;
  expect(Food).toBeTruthy();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Food)); });
  await act(async () => { (el.querySelector('button[title="Duplicate"]') as HTMLButtonElement).click(); });
  const yes = [...document.querySelectorAll('.modal button')].find((b) => (b.textContent || '').includes('Duplicate')) as HTMLButtonElement;
  await act(async () => { yes.click(); await new Promise((r) => setTimeout(r, 20)); });
  expect(added[0][0]).toBe('meal');
  expect(added[0][1]).toMatchObject({ meal: 'Breakfast', food: ['Poha'], date: today() });
  expect(added[0][1].id).not.toBe(1);
});
