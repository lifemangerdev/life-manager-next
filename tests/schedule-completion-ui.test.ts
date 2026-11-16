// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const setKey = vi.fn(), add = vi.fn(), patch = vi.fn();
const row = { id: 1, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', cat: 'Health', sub: [{ t: 'Warm up' }, { t: 'Weights' }] };
const store: any = { S: { prof: {} }, list: (k: string) => k === 'sch' ? [row] : [], add, patch, del() {}, setKey, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
it.each([
  ['Gym: not done', 'Gym', 'sch:1', true],
  ['Warm up: not done', 'Gym › Warm up', 'sch:1', true],
  ['Weights: not done', 'Gym › Warm up', 'sch:1', false],
  ['Gym: not done', 'Other', 'sch:2', false],
])('completion of %s respects the running timer %s', async (label, task, todoId, stopped) => {
  setKey.mockClear(); add.mockClear(); patch.mockClear(); localStorage.clear();
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sch', 'table');
  store.S.ttRun = { task, todoId, cat: 'Health', start: new Date(Date.now() - 120000).toISOString() };
  const { ScheduleWeek } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(ScheduleWeek)));
  const button = el.querySelector(`[aria-label="${label}"]`) as HTMLElement;
  expect(button).toBeTruthy();
  await act(async () => button.click());
  expect(setKey.mock.calls.some(([k, v]) => k === 'ttRun' && v === null)).toBe(stopped);
  expect(add.mock.calls.some(([k]) => k === 'tt')).toBe(stopped);
  expect(patch).toHaveBeenCalled();
  await act(async () => root.unmount()); el.remove();
});
