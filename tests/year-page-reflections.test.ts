// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const rows: Record<string, any[]> = {
  meal: [
    { id: 1, date: '2026-02-01', health: '🟢 Healthy', source: 'Homemade', cal: 500 },
    { id: 2, date: '2026-02-02', health: '🟢 Healthy', source: 'Outside', cal: 600 },
    { id: 3, date: '2026-02-03', health: '🔴 Unhealthy', source: 'Outside', cal: 400 },
    { id: 4, date: '2025-02-03', health: '🔴 Unhealthy', source: 'Outside', cal: 900 },
  ],
  con: [
    { id: 11, name: 'Asha', metOnline: '2026-01-10', met: '2026-03-01' },
    { id: 12, name: 'Nina', met: '2026-05-20' },
    { id: 13, name: 'Old friend', metOnline: '2025-01-01', met: '2026-02-01' },
  ],
  peopleLog: [{ id: 14, date: '2026-04-01', person: 'Asha' }],
  mt: [{ id: 15, date: '2026-04-01', title: 'Catch-up' }],
  goal: [
    { id: 21, title: 'Run 10k', by: '2026-08-01', status: 'Completed', area: 'Health' },
    { id: 22, title: 'Read 12 books', by: '2026-09-01', status: 'In progress', area: 'Personal' },
    { id: 23, title: 'Old goal', by: '2025-09-01', status: 'Completed', area: 'Personal' },
  ],
  tt: [
    { id: 31, date: '2026-03-01', cat: 'Work', mins: 60 },
    { id: 32, date: '2026-03-02', cat: 'Personal', mins: 120 },
    { id: 33, date: '2025-03-02', cat: 'Work', mins: 999 },
  ],
  hday: [{ id: 41, date: '2026-03-01', exMin: 45, exN: 1, dist: 5 }],
  stp: [{ id: 42, date: '2026-03-01', steps: 8000 }, { id: 43, date: '2026-03-02', steps: 10000 }],
  wt: [{ id: 44, date: '2026-01-02', w: 70 }, { id: 45, date: '2026-12-01', w: 68 }],
  inc: [
    { id: 51, date: '2026-06-01', type: 'Earning', amt: 50000 },
    { id: 52, date: '2026-06-02', type: 'Bank loan', owe: true, amt: 10000 },
    { id: 53, date: '2025-06-01', type: 'Earning', amt: 90000 },
  ],
  exp: [
    { id: 61, date: '2026-06-03', desc: 'Groceries', amt: 2000 },
    { id: 62, date: '2026-06-04', desc: 'EMI payment', amt: 1500 },
    { id: 63, date: '2025-06-04', desc: 'EMI payment', amt: 8000 },
  ],
  inv: [{ id: 71, date: '2026-06-05', cost: 5000 }],
  debt: [{ id: 81, date: '2026-06-06', direction: 'Lent', bal: 3000 }],
  yeartpl: [{ id: 91, name: 'Year', def: true, html: '<h3>✨ Highlights</h3><ul><li><br></li></ul>' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the year page shows template-based notes and reflections for diet, relationships, goals, time, fitness and money', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { YearPage } = await import('@/components/pages/planner');
  const { money } = await import('@/lib/util');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(YearPage, { year: 2026, onBack() {}, onCalendar() {} })); });
  const t = el.textContent || '';
  expect(t).toContain('2026 notes');
  expect((el.querySelector('.ed.rt') as HTMLElement)?.innerHTML).toContain('✨ Highlights');

  expect(t).toContain('Diet reflection');
  expect(t).toContain('🥦 Healthy vs Unhealthy');
  expect(t).toContain('🍳 Homemade or outside');
  expect(t).toContain('Meals logged');

  expect(t).toContain('Relationship reflection');
  expect(t).toContain('People met (first time)');
  expect(t).toContain('Asha');
  expect(t).toContain('Nina');
  expect(t).not.toContain('Old friend');

  expect(t).toContain('Goals reflection');
  expect(t).toContain('By status');
  expect(t).toContain('By area');
  expect(t).toContain('Completed');
  expect(t).toContain('Health');

  expect(t).toContain('Time reflection');
  expect(t).toContain('🧩 By category');
  expect(t).toContain('180 min (3 hr)');

  expect(t).toContain('Physical fitness reflection');
  expect(t).toContain('9,000');
  expect(t).toContain('70 → 68 kg');

  expect(t).toContain('Money reflection');
  for (const label of ['Money out', 'Money in', 'Money spent', 'Money earned', 'Money invested', 'Debt taken', 'Debt cleared']) expect(t).toContain(label);
  for (const v of [11500, 60000, 2000, 50000, 5000, 10000, 1500]) expect(t).toContain(money(v));
});

it('clicking a year in All years opens that year’s page', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-cal-view', 'years');
  const { Calendar } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Calendar)); });
  const thisYear = new Date().getFullYear();
  const card = (yr: number) => [...el.querySelectorAll('.cal-year-page')]
    .find((c) => c.getAttribute('aria-label') === `Open ${yr} page` || c.querySelector(`[aria-label="Open ${yr} page"]`));
  expect(card(thisYear - 1)?.getAttribute('data-past')).toBe('true');
  expect(card(thisYear)?.getAttribute('data-past')).toBeFalsy();
  expect(card(thisYear + 1)?.getAttribute('data-past')).toBeFalsy();
  const open = el.querySelector<HTMLButtonElement>(`[aria-label="Open ${thisYear} page"]`)!;
  expect(open).toBeTruthy();
  await act(async () => { open.click(); });
  expect(el.textContent).toContain('← All years');
  expect(el.textContent).toContain('🥗 Diet reflection');
  expect(el.textContent).toContain('💰 Money reflection');
});
