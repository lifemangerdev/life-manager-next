// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const data: Record<string, any[]> = {
  goal: [{ id: 1, title: 'Goal due today', by: T, status: 'In progress', why: 'x' }, { id: 2, title: 'Goal later', by: '2099-01-01', status: 'Not started', why: 'x' }],
  todo: [{ id: 3, text: 'Task due today', due: T, why: 'x' }, { id: 4, text: 'Task overdue', due: '2020-01-01', why: 'x' }, { id: 5, text: 'Task later', due: '2099-01-01', why: 'x' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('📅 what’s in Today or ⚠️ Overdue isn’t listed again in 🏔️ Goals / ✅ Todo', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open: () => {} })); });
  const titles = [...el.querySelectorAll('.ov-open')].map((b) => b.textContent || '');
  for (const t of ['Goal due today', 'Task due today', 'Task overdue', 'Goal later', 'Task later']) expect(titles.filter((x) => x.includes(t)), t).toHaveLength(1);
  const heads = [...el.querySelectorAll('h3')].map((x) => (x.textContent || '').replace(/\s+/g, ' '));
  expect(heads).toContain('🏔️ Goals (1)'); expect(heads).toContain('✅ Todo (1)');
});
