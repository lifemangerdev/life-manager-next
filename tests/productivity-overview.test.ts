import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const D = '2026-11-07';
const rows: Record<string, any[]> = {
  goal: [{ id: 1, title: 'Run a marathon', status: 'In progress', share: 'Personal' }],
  todo: [{ id: 2, text: 'Pay rent', due: D, status: 'Not started' }, { id: 3, text: 'Old bill', due: '2026-11-01', status: 'Not started' }],
  hab: [{ id: 4, name: 'Meditate', rec: 'Daily', log: { [D]: 1 } }, { id: 5, name: 'Wash car', rec: 'Weekly', days: ['Sun'] }],
  tt: [{ id: 6, date: D, mins: 45, task: 'Deep work' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/util', async (o) => ({ ...(await o<any>()), today: () => D }));

it('Productivity has an Overview tab first: goals, todo, habits, schedule, calendar, time and journal at a glance', async () => {
  const { NAV } = await import('@/lib/config');
  const i = NAV.findIndex((n) => n.k === 'prod');
  expect(NAV[i]).toMatchObject({ t: 'Productivity Overview', group: 'Productivity' });
  expect(NAV[i + 1].k).toBe('goals');
  const { ProductivityOverview } = await import('@/components/pages/goals');
  const html = renderToString(h(ProductivityOverview));
  for (const t of ['Vision and Goals', 'Todo', 'Habit Tracker', 'Schedule today', 'Calendar', 'Time Tracker', 'Journal']) expect(html).toContain(t);
  // a Sunday habit isn't due on a Saturday: 1 of 1 done
  expect(html).toContain('1 / 1');
  expect(html).toContain('Overdue');
  // both sections, each under its heading
  expect(html.indexOf('🎯 Productivity')).toBeLessThan(html.indexOf('Vision and Goals'));
  expect(html.indexOf('⏰ Time')).toBeLessThan(html.indexOf('Schedule today'));
  expect(html.indexOf('Journal')).toBeLessThan(html.indexOf('⏰ Time'));
  expect(html).toContain('Ideal schedule');
});

it('grouped Goals / Todo cards keep their buttons apart from the text (full width)', async () => {
  const { readFileSync } = await import('node:fs');
  expect(readFileSync('components/pages/planner.tsx', 'utf8')).toContain('<span className="card-acts">');
  expect(readFileSync('components/pages/goals.tsx', 'utf8')).toContain('<span className="card-acts">');
  expect(readFileSync('app/globals.css', 'utf8')).toMatch(/\.tcat-t\{flex:1 1 0;overflow-wrap:anywhere/);
});
