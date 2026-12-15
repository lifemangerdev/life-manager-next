// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const data: Record<string, any[]> = {
  goal: [
    { id: 1, title: 'Goal B', by: T, todaySection: 'B', status: 'Not started' },
    { id: 2, title: 'Parent', steps: [{ t: 'Step C', date: T, kind: 'Todo', todaySection: 'C' }], status: 'In progress' },
  ],
  todo: [{ id: 3, text: 'Task A', due: T, todaySection: 'A', status: 'Not started' }],
  bud: [{ id: 4, name: 'Purchase D', due: T, todaySection: 'D', important: true, urgent: true, share: 'Personal', cur: 1 }],
};
const patch = vi.fn((k: string, id: number, changes: Record<string, any>) => {
  const row = (data[k] || []).find((item) => String(item.id) === String(id));
  if (row) Object.assign(row, changes);
});
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' }) }));
let scope = 'all';
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('shows draggable Today groups for goals, tasks, steps, and scheduled purchases', async () => {
  scope = 'all';
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(GoalsOverview, { open: () => {} })); });
  const section = el.querySelector('section[aria-label="Today"]') as HTMLElement;
  expect([...section.querySelectorAll('.ov-today-group-h b')].map((node) => node.textContent)).toEqual(['A', 'B', 'C', 'D', 'E', 'Unassigned']);
  const row = (text: string) => [...section.querySelectorAll<HTMLElement>('li[data-sort-id]')].find((item) => item.textContent?.includes(text));
  expect(row('Task A')?.dataset.sortGroup).toBe('today-A');
  expect(row('Goal B')?.dataset.sortGroup).toBe('today-B');
  expect(row('Step C')?.dataset.sortGroup).toBe('today-C');
  expect(row('Purchase D')?.dataset.sortGroup).toBe('today-D');
  expect([...section.querySelectorAll<HTMLElement>('[data-sort-zone]')].map((zone) => zone.dataset.sortZone)).toEqual(TODAY_ZONE_KEYS);
  await act(async () => { root.unmount(); });
});

it('persists a dragged row in its destination Today group', async () => {
  scope = 'all';
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(GoalsOverview, { open: () => {} })); });
  const source = [...el.querySelectorAll<HTMLElement>('li[data-sort-id]')].find((item) => item.textContent?.includes('Task A'))!;
  const destination = el.querySelector<HTMLElement>('[data-sort-zone="today-E"]')!;
  const elementFromPoint = document.elementFromPoint;
  document.elementFromPoint = () => destination;
  const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 1, clientY: 1 });
  Object.defineProperty(down, 'pointerType', { value: 'mouse' });
  await act(async () => {
    source.dispatchEvent(down);
    window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 20, clientY: 20 }));
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
  });
  expect(patch).toHaveBeenCalledWith('todo', 3, expect.objectContaining({ todaySection: 'E', todayOrder: 0 }));
  document.elementFromPoint = elementFromPoint;
  await act(async () => { root.unmount(); });
});

it('keeps Personal and Work Today layouts ungrouped while retaining their drag zones', async () => {
  scope = 'life';
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(GoalsOverview, { open: () => {} })); });
  const section = el.querySelector('section[aria-label="Today"]') as HTMLElement;
  expect(section.querySelector('.ov-today-groups')).toBeNull();
  expect(section.querySelector('[data-sort-zone="today-g"]')).not.toBeNull();
  expect(section.querySelector('[data-sort-zone="today-t"]')).not.toBeNull();
  await act(async () => { root.unmount(); });

  scope = 'work';
  [...data.goal, ...data.todo].forEach((row) => { row.share = 'Work'; });
  const workRoot = createRoot(el);
  await act(async () => { workRoot.render(h(GoalsOverview, { open: () => {} })); });
  const workSection = el.querySelector('section[aria-label="Today"]') as HTMLElement;
  expect(workSection.querySelector('.ov-today-groups')).toBeNull();
  expect(workSection.querySelector('[data-sort-zone="today-g"]')).not.toBeNull();
  expect(workSection.querySelector('[data-sort-zone="today-t"]')).not.toBeNull();
  await act(async () => { workRoot.unmount(); });
});

const TODAY_ZONE_KEYS = ['today-A', 'today-B', 'today-C', 'today-D', 'today-E', 'today-Unassigned'];
