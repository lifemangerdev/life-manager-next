// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';
import { skippedOn, withSkip } from '@/lib/schedDay';
import { upcomingAlarms } from '@/components/NativeAlarms';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const rows: any[] = [{ id: 1, title: 'Wake up', from: '04:00', to: '04:30', rec: 'Daily' }, { id: 2, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily' }];
const patches: any[] = [], dels: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'schi' ? rows : []), add() {}, del(...a: any[]) { dels.push(a); }, patch(k: string, id: number, c: any) { patches.push([k, id, c]); Object.assign(rows.find((r) => r.id === id), c); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it("✕ on Today's schedule removes the activity for today only, never deleting it; it can be put back", async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'today'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-schi', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ScheduleIdeal)); });
  const gymLine = [...el.querySelectorAll('.line')].find((l) => l.textContent?.includes('Gym'))!;
  const x = gymLine.querySelector('button[aria-label^="Remove from today"]') as HTMLButtonElement;
  expect(x).not.toBeNull();
  await act(async () => { x.click(); });
  expect(dels).toEqual([]);
  expect(patches.at(-1)).toEqual(['schi', 2, { skip: [t] }]);
  await act(async () => { root.render(h(ScheduleIdeal)); });
  expect([...el.querySelectorAll('.line')].some((l) => l.textContent?.includes('Gym'))).toBe(false);
  const back = [...el.querySelectorAll('.day-removed button')].find((b) => b.textContent?.includes('Gym')) as HTMLButtonElement;
  expect(back).toBeTruthy();
  // still in the ideal schedule
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '✨ Ideal schedule (early morning)') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Gym');
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '📅 Today’s schedule') as HTMLButtonElement).click(); });
  await act(async () => { ([...el.querySelectorAll('.day-removed button')].find((b) => b.textContent?.includes('Gym')) as HTMLButtonElement).click(); });
  expect(patches.at(-1)).toEqual(['schi', 2, { skip: [] }]);
});

it("a removed day doesn't ring, and the next day does", () => {
  const now = new Date(t + 'T00:30:00');
  const list = (k: string) => (k === 'schi' ? [{ id: 2, title: 'Gym', from: '06:00', rec: 'Daily', skip: [t] }] : []);
  const days = upcomingAlarms(list, { prof: {} }, now).filter((a) => a.title === '⏰ Gym').map((a) => new Date(a.at).getDate());
  expect(days).not.toContain(now.getDate());
  expect(days.length).toBeGreaterThan(0);
  expect(skippedOn({ skip: [t] }, t)).toBe(true);
  expect(withSkip({ skip: ['2000-01-01'] }, t, true, t)).toEqual([t]);
});

it('📋 Make same as ideal schedule: changed times and removed activities go back to the ideal schedule, for that day only', async () => {
  try { localStorage.setItem('lifemgr-schi-mode', 'list'); } catch {} // 📋 Activities (the 🕒 Day view is the default now)
  rows[0].times = { [t]: { from: '09:00', to: '09:30' } }; rows[1].skip = [t];
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const btn = [...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith('📋 Make same as ideal schedule')) as HTMLButtonElement;
  expect(btn.textContent).toContain('(2 changes)');
  expect(btn.disabled).toBe(false);
  patches.length = 0;
  await act(async () => { btn.click(); });
  expect(patches).toEqual([['schi', 1, { times: {}, skip: [] }], ['schi', 2, { times: {}, skip: [] }]]);
  expect(dels).toEqual([]);
});
