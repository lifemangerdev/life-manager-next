// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-07';
const rows: Record<string, any[]> = {
  ev: [{ id: 1, title: 'Wedding', date: D }],
  goal: [{ id: 2, title: 'Run 10k', by: D, share: 'Personal', status: 'Not started' }],
  todo: [{ id: 3, text: 'Pay rent', due: D, status: 'Not started' }],
  hab: [{ id: 4, name: 'Meditate', rec: 'Daily' }],
  bud: [
    { id: 5, name: 'EV Loader Vehicle', rec: 'Weekly', days: ['Mon'], use: 'Daily', share: 'Personal' },
    { id: 6, name: 'Archived payment', rec: 'Weekly', days: ['Mon'], arch: true },
    { id: 7, name: 'Daily payment', rec: 'Daily', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/util', async (o) => ({ ...(await o<any>()), today: () => D }));

it('the calendar shows events and goals by default, and the switches show or hide todo, meals, workouts and habits', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.removeItem('lifemgr-cal-show');
  localStorage.setItem('lifemgr-cal-view', 'week');
  const { Calendar } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Calendar)); });
  const toggles = [...el.querySelectorAll('.cal-tog')];
  expect(toggles.map((b) => [b.textContent?.replace('✓ ', ''), b.getAttribute('aria-pressed')])).toEqual([
    ['📅 Events', 'true'], ['🏔️ Goals', 'true'], ['🎊 Festivals & holidays', 'true'], ['☐ Todo', 'false'], ['🍽️ Meal plan', 'false'], ['🏋️ Workout plan', 'false'], ['🔁 Habits', 'false'], ['💳 Budget payments', 'true'],
  ]);
  const week = () => el.querySelector('.wk')!.textContent || '';
  expect(week()).toContain('Wedding');
  expect(week()).toContain('Run 10k');
  expect(week()).not.toContain('Pay rent');
  expect(week()).not.toContain('Meditate');
  await act(async () => { (toggles[3] as HTMLElement).click(); (toggles[6] as HTMLElement).click(); });
  expect(week()).toContain('Pay rent');
  expect(week()).toContain('Meditate');
  expect(JSON.parse(localStorage.getItem('lifemgr-cal-show')!)).toMatchObject({ todo: true, hab: true });
  const vehicleDays = () => [...el.querySelectorAll('.wkd')].filter((day) => day.textContent?.includes('EV Loader Vehicle'));
  expect(vehicleDays()).toHaveLength(1);
  expect(vehicleDays()[0].querySelector('.wkh .mu')?.textContent).toBe('Mon');
  expect(week()).not.toContain('Archived payment');
  expect(week()).not.toContain('Daily payment');
  await act(async () => el.querySelector<HTMLButtonElement>('[aria-label=Next]')!.click());
  expect(vehicleDays()).toHaveLength(1);
  expect(vehicleDays()[0].querySelector('.wkh .mu')?.textContent).toBe('Mon');
  await act(async () => (toggles[7] as HTMLElement).click());
  expect(vehicleDays()).toHaveLength(0);
});

it('status colour classes: Not started brown, In progress yellow, Completed green', async () => {
  const { statusCls } = await import('@/components/Crud');
  expect([statusCls('Not started'), statusCls('In progress'), statusCls('Completed'), statusCls('')]).toEqual(['s-not-started', 's-in-progress', 's-completed', 's-not-started']);
  const { readFileSync } = await import('node:fs');
  const css = readFileSync('app/globals.css', 'utf8');
  expect(css).toMatch(/--st-ns:#8b5a2b.*--st-ip:#fde68a.*--st-c:#bbf7d0/);
});

it('the calendar’s ＋ Add event is at the top, by Today, and opens the form for the day picked', async () => {
  const { Calendar } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Calendar)); });
  const top = el.querySelector('.cn')!;
  const btn = [...top.querySelectorAll('button')].find((b) => /Add event/.test(b.textContent || '')) as HTMLElement;
  expect(btn).toBeTruthy();
  // no second one at the bottom
  expect([...el.querySelectorAll('button')].filter((b) => /Add event/.test(b.textContent || '')).length).toBe(1);
  await act(async () => { btn.click(); });
  const form = [...document.querySelectorAll('form')].pop()!;
  expect((form.querySelector('input[name="date"]') as HTMLInputElement)?.value).toBe(D);
});
