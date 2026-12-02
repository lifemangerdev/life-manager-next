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

it('changing a parent step in Schedule leaves nested steps as they are', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  localStorage.setItem('lifemgr-view-sch', 'table');
  const { ScheduleWeek } = await import('@/components/pages/planner');
  const initial = rows.sch[0].sub;
  const children = [{ t: 'Stretch', s: 1 }, { t: 'Walk', s: 1, d: true }, { t: 'Run', s: 1, x: 1 }];
  rows.sch[0].sub = [{ t: 'Warm up' }, ...children];
  patch.mockClear();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(ScheduleWeek)));
    const tick = host.querySelector<HTMLButtonElement>('[aria-label="Warm up: not done"]')!;
    expect(tick).toBeTruthy();
    await act(async () => tick.click());
    expect(patch).toHaveBeenCalledWith('sch', 1, expect.objectContaining({
      sub: [{ t: 'Warm up', d: true }, ...children],
    }));
  } finally {
    rows.sch[0].sub = initial;
    await act(async () => root.unmount());
    host.remove();
  }
});
