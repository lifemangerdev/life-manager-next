// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const setKey = vi.fn(), add = vi.fn();
const rows: Record<string, any[]> = { sch: [{ id: 1, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', cat: 'Health', sub: [{ t: 'Warm up' }, { t: 'Weights' }] }] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('▶ on a sub-activity times it, linked to its activity', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sch', 'table');
  const { ScheduleWeek } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleWeek)); });
  const play = el.querySelector('button[aria-label="Start timer for Warm up"]') as HTMLElement;
  expect(play).toBeTruthy();
  await act(async () => { play.click(); await new Promise((r) => setTimeout(r, 50)); });
  expect(setKey.mock.calls.find(([k]) => k === 'ttRun')?.[1]).toMatchObject({ task: 'Gym › Warm up', todoId: 'sch:1', cat: 'Health' });
});
