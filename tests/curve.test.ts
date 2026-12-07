// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { buckets, curvePath, highLow, ticks } from '@/lib/curve';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows = [
  { id: 1, date: '2026-01-05', amt: 100 }, { id: 2, date: '2026-01-20', amt: 300 },
  { id: 3, date: '2026-03-02', amt: 900 }, { id: 4, date: '2026-05-01', amt: 50 }, { id: 5, date: '2025-12-31', amt: 200 }, { id: 6, date: '', amt: 999 },
];
const amt = (r: any) => +r.amt || 0;

it('adds up by month, quarter and year, keeping empty periods as 0', () => {
  const m = buckets(rows, 'month', amt, '2026-05-15');
  expect(m.map((b) => [b.label, b.total])).toEqual([['Dec 2025', 200], ['Jan 2026', 400], ['Feb 2026', 0], ['Mar 2026', 900], ['Apr 2026', 0], ['May 2026', 50]]);
  expect(m[1]).toMatchObject({ count: 2, top: 300 });
  expect(m[5].open).toBe(true);
  expect(buckets(rows, 'quarter', amt, '2026-05-15').map((b) => [b.label, b.total])).toEqual([['Q4 2025', 200], ['Q1 2026', 1300], ['Q2 2026', 50]]);
  expect(buckets(rows, 'year', amt, '2030-01-01').map((b) => [b.label, b.total, b.open])).toEqual([['2025', 200, false], ['2026', 1350, false]]);
});

it('a period still under way can be the high but not the low', () => {
  const m = buckets(rows, 'month', amt, '2026-05-15');
  expect(highLow(m)).toEqual({ high: 3, low: 2 });
  const q = buckets(rows, 'quarter', amt, '2026-05-15');
  expect(q[highLow(q).low].label).toBe('Q4 2025');
  expect(highLow(buckets([rows[0]], 'month', amt, '2026-05-15'))).toEqual({ high: -1, low: -1 });
});

it('the curve passes through every point without overshooting', () => {
  const pts: [number, number][] = [[0, 10], [10, 0], [20, 10], [30, 10]];
  const d = curvePath(pts);
  expect(d.startsWith('M0,10')).toBe(true);
  expect(d).toContain(' 10,0C');
  expect(d.endsWith(' 30,10')).toBe(true);
  const ys = [...d.matchAll(/[ C,M]?[\d.-]+,([\d.-]+)/g)].map((m) => +m[1]);
  expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...ys)).toBeLessThanOrEqual(10);
  expect(ticks(900).at(-1)).toBeGreaterThanOrEqual(900);
});

it('shows up as a view on Expenses and Money In, with high and low named', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'exp' || k === 'inc' ? rows : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
  vi.doMock('@/lib/store', async (o: any) => ({ ...(await o()), useStore: () => store }));
  const { Expenses, Income } = await import('@/components/pages/finance');
  for (const P of [Expenses, Income]) {
    const el = document.createElement('div'); document.body.append(el);
    const root = createRoot(el);
    await act(async () => { root.render(h(P)); });
    await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => /Curve/.test(b.textContent || '')) as HTMLElement).click(); });
    expect(el.querySelector('.txcv svg')).toBeTruthy();
    expect(el.textContent).toMatch(/High/);
    expect(el.textContent).toMatch(/Low/);
    await act(async () => { ([...el.querySelectorAll('.txcv .vtog button')].find((b) => b.textContent === 'Quarter') as HTMLElement).click(); });
    expect(el.textContent).toContain('Q1 2026');
    await act(async () => { ([...el.querySelectorAll('.txcv .vtog button')].find((b) => b.textContent === 'Year') as HTMLElement).click(); });
    expect(el.textContent).toContain('2025');
    await act(async () => { ([...el.querySelectorAll('.txcv .vtog button')].find((b) => b.textContent === 'Month') as HTMLElement).click(); root.unmount(); });
    localStorage.clear();
  }
});

it('analytics has the curve, by amount or number of transactions', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ExpenseAnalytics, { biz: '*' })); });
  expect(el.querySelector('.txcv svg')).toBeTruthy();
  expect(el.querySelector('.txcv')!.textContent).toContain('₹900');
  await act(async () => { ([...el.querySelectorAll('.txcv .vtog button')].find((b) => b.textContent === 'Transactions') as HTMLElement).click(); });
  expect(el.querySelector('.txcv')!.textContent).toMatch(/High 2 transactions/);
  await act(async () => { root.unmount(); });
});

it('adds up by week, from the day weeks start on', async () => {
  const rows = [{ date: '2026-10-26', amt: 10 }, { date: '2026-11-01', amt: 5 }, { date: '2026-11-02', amt: 7 }, { date: '2026-11-16', amt: 1 }];
  const w = buckets(rows, 'week', (r) => r.amt, '2026-11-17');
  expect(w.map((b) => [b.label, b.total])).toEqual([['26 Oct 26', 15], ['2 Nov 26', 7], ['9 Nov 26', 0], ['16 Nov 26', 1]]);
  expect(w.at(-1)!.open).toBe(true);
  // weeks from Sunday
  expect(buckets(rows, 'week', (r) => r.amt, '2026-11-17', 0).map((b) => [b.label, b.total])).toEqual([['25 Oct 26', 10], ['1 Nov 26', 12], ['8 Nov 26', 0], ['15 Nov 26', 1]]);
});

it('expense analytics has a sub-category chart, and the curve a Week option', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'exp' ? [{ id: 1, date: today(), amt: 100, cat: 'Food › Snacks' }, { id: 2, date: today(), amt: 50, cat: 'Food' }] : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
  vi.doMock('@/lib/store', async (o: any) => ({ ...(await o()), useStore: () => store }));
  // (All mode shows the category charts once, by side: checked on the Personal side)
  vi.doMock('@/lib/scope', async (o: any) => ({ ...(await o()), useScope: () => 'life' }));
  vi.resetModules();
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ExpenseAnalytics, { biz: '*' })); });
  const sub = [...el.querySelectorAll('.card')].find((c) => /By sub-category/.test(c.textContent || ''))!.textContent!;
  expect(sub).toContain('Snacks (Food)'); // a sub-category is named first, its category after
  expect(sub).toContain('Food (general)');
  expect([...el.querySelectorAll('.txcv .vtog button')].map((b) => b.textContent)).toContain('Week');
  await act(async () => { root.unmount(); });
});
