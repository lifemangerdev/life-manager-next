// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const data: Record<string, any[]> = { todo: [{ id: 1, text: 'Alpha', due: t, status: 'Not started' }, { id: 2, text: 'Beta', due: t, status: 'Not started' }, { id: 3, text: 'Gamma', due: t, status: 'Not started' }] };
const store: any = { S: { prof: {}, me: {}, dayOrder: { [t]: ['t:3', 't:1'] } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✋ 📅 Today: tasks in the order you dragged them, each one draggable', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open() {} })); });
  const sec = el.querySelector('[aria-label="Today"]')!;
  expect([...sec.querySelectorAll('.ov-drag .ov-t')].map((b) => (b.getAttribute('aria-label') || '').replace(/^Open /, ''))).toEqual(['Gamma', 'Alpha', 'Beta']);
  expect(sec.querySelectorAll('[data-sort-id]').length).toBe(3);
});

it('✋ ⚠️ Overdue: tasks in the order you dragged them too', async () => {
  data.todo = [{ id: 7, text: 'Late A', due: '2020-01-01', status: 'Not started' }, { id: 8, text: 'Late B', due: '2020-01-02', status: 'Not started' }];
  store.S.dayOrder = { overdue: ['t:8', 't:7'] };
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open() {} })); });
  const sec = el.querySelector('[aria-label="Overdue"]')!;
  expect([...sec.querySelectorAll('.ov-drag .ov-t')].map((b) => (b.getAttribute('aria-label') || '').replace(/^Open /, ''))).toEqual(['Late B', 'Late A']);
});
