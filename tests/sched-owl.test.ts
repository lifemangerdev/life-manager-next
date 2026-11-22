// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }],
  scho: [{ id: 2, title: 'Late breakfast', from: '10:30', to: '11:00', rec: 'Daily' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🦉 Ideal schedule (night owl): its own tab and list, beside ✨ Ideal schedule (early morning)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owl'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-scho', 'table');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.scho.f.map((f) => f.n)).toEqual(C.schi.f.map((f) => f.n));
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const tabs = [...el.querySelectorAll('.sched-which button')].map((b) => b.textContent);
  expect(tabs.slice(1, 4)).toEqual(['✨ Ideal schedule (all)', '✨ Ideal schedule (early morning)', '🦉 Ideal schedule (night owl)']);
  expect(el.textContent).toContain('Late breakfast');
  expect(el.textContent).not.toContain('Wake up');
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /early morning/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Wake up');
  expect(el.textContent).not.toContain('Late breakfast');
});

it('📅 the Schedule opens on Today’s schedule in the Day view; leaving it forgets the tab picked; ⚙️ Settings picks the schedule that’s on', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  localStorage.setItem('lifemgr-sched-day', 'today'); localStorage.setItem('lifemgr-schi-mode', 'day');
  store.S.prof = { schedOn: 'owl' };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ScheduleIdeal)); });
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe('📅 Today’s schedule');
  store.setKey = (k: string, v: any) => { store.S[k] = v; };
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /Settings/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { (el.querySelector('input[name=sched-on][value=early]') as HTMLInputElement).click(); });
  expect(store.S.prof.schedOn).toBe('early');
  await act(async () => { root.unmount(); });
  expect(localStorage.getItem('lifemgr-sched-day')).toBe('today');
  expect(localStorage.getItem('lifemgr-schi-mode')).toBe('day');
  store.S.prof = {};
});

it('⏱ Now shows in the 📋 Activities view of the ideal schedules', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  localStorage.setItem('lifemgr-sched-day', 'ideal'); localStorage.setItem('lifemgr-schi-mode', 'list');
  store.S.prof = {};
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  expect(el.querySelector('.now-btn')).toBeTruthy();
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /night owl/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.querySelector('.now-btn')).toBeTruthy();
});

it('📅 Today’s schedule follows the schedule that’s on: night owl’s activities when night owl is on', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  store.S.prof = { schedOn: 'owl' };
  localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-scho', 'list'); localStorage.setItem('lifemgr-view-schi', 'list');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /Today’s schedule/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Late breakfast');
  expect(el.textContent).not.toContain('Wake up');
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /night owl/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.querySelector('button.owl-copy')).toBeNull(); // 📋 Copy from early morning: not while night owl is on
  store.S.prof = {};
});
