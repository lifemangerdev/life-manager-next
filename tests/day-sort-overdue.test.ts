// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';
import { overdueSinceText, withOverdueSince } from '@/lib/resources';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const ago = (n: number) => { const d = new Date(T + 'T12:00'); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const data: Record<string, any[]> = {
  goal: [],
  todo: [
    { id: 1, text: 'Zebra task', due: T, dueT: '09:00', plc: '8', status: 'Not started' },
    { id: 2, text: 'Apple task', due: T, dueT: '18:00', plc: '7', status: 'In progress', overdueSince: ago(3) },
  ],
  plc: [{ id: 7, title: 'Bank' }, { id: 8, title: 'Office' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('⚠️ a to-do moved off a passed deadline keeps when it fell overdue', () => {
  expect(withOverdueSince('todo', { due: ago(3) }, { due: T }, T).overdueSince).toBe(ago(3));
  expect(withOverdueSince('todo', { due: ago(5), overdueSince: ago(9) }, { due: T }, T).overdueSince).toBe(ago(9)); // the first time
  expect(withOverdueSince('todo', { due: T }, { due: ago(-2) }, T).overdueSince).toBeUndefined(); // wasn't overdue
  expect(withOverdueSince('goal', { by: ago(1) }, { by: T }, T).overdueSince).toBe(ago(1));
  expect(overdueSinceText({ overdueSince: ago(3) }, T)).toBe('Overdue since 3 days');
  expect(overdueSinceText({ overdueSince: ago(3), status: 'Completed' }, T)).toBe('');
});

it('📅 Today sorts by place, due, status…; rows show just their sentence, and ⚠️ overdue since in red', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open: () => {} })); });
  const sec = el.querySelector('section[aria-label=Today]') as HTMLElement;
  const sel = sec.querySelector('select.ov-day-sort') as HTMLSelectElement;
  expect([...sel.options].map((o) => o.value)).toEqual(['mine', 'place', 'due', 'area', 'status', 'deleg']);
  const names = () => [...sec.querySelectorAll('.ov-open')].map((b) => b.getAttribute('aria-label'));
  await act(async () => { sel.value = 'place'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(names()).toEqual(['Open Apple task', 'Open Zebra task']); // Bank before Office
  await act(async () => { sel.value = 'due'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(names()).toEqual(['Open Zebra task', 'Open Apple task']); // 9:00 before 18:00
  expect(sec.querySelector('.ov-sum')?.textContent).toMatch(/Zebra task/);
  expect(sec.querySelector('.ov-od-since')?.textContent).toBe('⚠️ Overdue since 3 days');
});
