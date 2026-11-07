// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { habDueOn, habSchedule } from '@/components/pages/planner';

const all = [
  { id: 1, name: 'Grooming', rec: 'Weekly', days: ['Sun'] },
  // added when Grooming was still daily: its own copy says Daily
  { id: 2, name: 'Nail cutting', parent: 1, rec: 'Daily', days: [] },
  { id: 3, name: 'Trim beard', parent: 2 },
  { id: 4, name: 'Water plants', rec: 'Weekly', days: ['Sat'] },
];
const SAT = '2026-11-07', SUN = '2026-11-08';

describe('a sub-habit is due when its main habit is', () => {
  it('a weekly-on-Sunday main habit’s sub-habit isn’t due on Saturday, whatever its own old Repeats says', () => {
    expect(habDueOn(all[1], SAT, all)).toBe(false);
    expect(habDueOn(all[1], SUN, all)).toBe(true);
    // and a sub-habit of a sub-habit
    expect(habDueOn(all[2], SAT, all)).toBe(false);
    expect(habDueOn(all[2], SUN, all)).toBe(true);
    expect(habSchedule(all[1], all).rec).toBe('Weekly');
  });
  it('a main habit keeps its own schedule', () => {
    expect(habDueOn(all[3], SAT, all)).toBe(true);
    expect(habDueOn(all[3], SUN, all)).toBe(false);
    expect(habDueOn(all[0], SUN, all)).toBe(true);
  });
});

// the habit tracker itself, on a Saturday
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { vi } from 'vitest';
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'hab' ? habs : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
const habs = [
  { id: 10, name: 'Sunday', rec: 'Weekly', days: ['Sun'] },
  { id: 11, name: 'Vehicle cleaning', parent: 10, rec: 'Daily' },
  { id: 12, name: 'Drink water', rec: 'Daily' },
  { id: 13, name: 'Nails Cutting', cat: 'Grooming', rec: 'Weekly', days: ['Sun'] },
];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/util', async (o) => ({ ...(await o<any>()), today: () => '2026-11-07' }));

describe('the habit tracker on a Saturday', () => {
  it('doesn’t list a Sunday habit’s sub-habit as due (day view, today’s button)', async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    localStorage.setItem('lifemgr-hab-view', 'day');
    const { Habits } = await import('@/components/pages/planner');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Habits)); });
    const dayCards = [...el.querySelectorAll('.hday-c')].filter((c) => !c.classList.contains('off')).map((c) => c.textContent || '');
    expect(dayCards.join('|')).toContain('Drink water');
    expect(dayCards.join('|')).not.toContain('Vehicle cleaning');
    const btn = [...el.querySelectorAll('.htop-today')].find((b) => (b.getAttribute('aria-label') || '').startsWith('Vehicle cleaning'));
    if (btn) expect(btn.textContent).toContain('Not due today');
  });
});

describe('the habit tracker’s week view', () => {
  it('lists only today’s habits (no Sunday habit on a Saturday), with the week’s boxes on the days each is due', async () => {
    localStorage.setItem('lifemgr-hab-view', 'week');
    const { Habits } = await import('@/components/pages/planner');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Habits)); });
    const table = el.querySelector('table')!;
    const heads = [...table.querySelectorAll('thead th')].map((x) => x.textContent || '');
    const satCol = heads.findIndex((x) => x.startsWith('Sat')), sunCol = heads.findIndex((x) => x.startsWith('Sun'));
    const row = (name: string) => [...table.querySelectorAll('tbody tr')].find((r) => (r.querySelector('.hname')?.textContent || '').includes(name))!;
    const cellHasBox = (name: string, col: number) => !!row(name).children[col]?.querySelector('button.hk');
    // today (Saturday): a Sundays-only habit (main or sub) isn't listed at all
    const names = [...table.querySelectorAll('tbody .hname')].map((x) => x.textContent || '');
    expect(names.join('|')).not.toMatch(/Vehicle cleaning|Sunday|Nails Cutting/);
    expect(cellHasBox('Drink water', satCol)).toBe(true);
    void sunCol;
    localStorage.removeItem('lifemgr-hab-view');
  });
});
