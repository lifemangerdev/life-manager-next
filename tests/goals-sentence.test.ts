// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const data: Record<string, any[]> = {
  goal: [{ id: 1, title: 'Run a marathon', area: 'Health', by: T, byT: '18:00', horizon: '1 year', why: 'stay fit', deleg: '', status: 'In progress', photo: { id: 'p1', url: 'https://x.test/run.jpg' } }],
  todo: [{ id: 2, text: 'Call the bank', due: T, dueT: '11:00', horizon: '1 day', why: 'to fix my card', deleg: '9', status: 'Not started' }],
  con: [{ id: 9, name: 'Ravi' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('🗣️ Vision and Goals › All: goals read "Complete …", to-dos "Do …", with their cover photo', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open: () => {} })); });
  const txt = (el.textContent || '').replace(/\s+/g, ' ');
  expect(txt).toMatch(/Complete Run a marathon for .*Health.* before the end of .+ at 6:00 pm \(within 1 year\) to stay fit\. Assigned to me\./i);
  expect(txt).toMatch(/Do Call the bank .*before the end of .+ at 11:00 am \(within 1 day\) to fix my card\. Assigned to Ravi\./i);
  expect(el.querySelector('img.ov-cover')?.getAttribute('src')).toBe('https://x.test/run.jpg');
});
