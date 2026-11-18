// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  goal: [
    { id: 1, title: 'Alpha', by: '2099-01-01', ord: 2, why: 'x' },
    { id: 2, title: 'Beta', by: '2099-06-01', ord: 0, why: 'x' },
    { id: 3, title: 'Gamma', by: '2099-03-01', ord: 1, why: 'x' },
  ],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('✋ 🏔️ Goals on the All tab: your own order by default, each row draggable; Deadline sort still there', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open: () => {} })); });
  const sec = [...el.querySelectorAll('section')].find((s) => /🏔️ Goals/.test(s.querySelector('h3')?.textContent || '')) as HTMLElement;
  const sel = sec.querySelector('select[aria-label="Sort goals"]') as HTMLSelectElement;
  expect(sel.value).toBe('mine');
  const order = () => [...sec.querySelectorAll('.ov-open')].map((b) => (b.getAttribute('aria-label') || '').replace(/^Open /, ''));
  expect(order()).toEqual(['Beta', 'Gamma', 'Alpha']);
  expect(sec.querySelectorAll('li.ov-drag')).toHaveLength(3);
  await act(async () => { sel.value = 'due'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(order()).toEqual(['Alpha', 'Gamma', 'Beta']);
  expect(sec.querySelectorAll('li.ov-drag')).toHaveLength(0);
});
