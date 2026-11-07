// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const patch = vi.fn();
const rows: Record<string, any[]> = { sch: [{ id: 1, title: 'Gym', from: '06:00', rec: 'Daily', sub: [{ t: 'Warm up' }, { t: 'Weights', d: true }] }] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('ticking an activity leaves its sub-activities as they are', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sch', 'table');
  const { ScheduleWeek } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleWeek)); });
  const tick = el.querySelector('button[aria-label="Gym: not done"]') as HTMLElement;
  expect(tick).toBeTruthy();
  await act(async () => { tick.click(); });
  const [, id, changes] = patch.mock.calls.find(([k]) => k === 'sch')!;
  expect(id).toBe(1);
  expect(changes.done).toBe(true);
  expect(changes).not.toHaveProperty('sub');
});
