// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen', status: 'Active' }],
  goal: [
    { id: 1, title: 'Run', kind: 'Goal', share: 'Personal', important: true, urgent: true },
    { id: 2, title: 'Launch menu', kind: 'Todo', share: 'Work', biz: ['7'], important: true },
    { id: 3, title: 'Something', share: 'Personal' },
  ],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('📊 Vision and Goals analytics: Todo vs Goal vs Unassigned, Personal vs Work (and which business), Priority', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-goal-level', 'an');
  const { Goals } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Goals)); });
  const an = [...el.querySelectorAll('button')].find((b) => /📊 Analytics/.test(b.textContent || '')) as HTMLButtonElement | undefined;
  if (an) await act(async () => { an.click(); });
  const txt = el.textContent || '';
  for (const t of ['Todo vs Goal vs Unassigned', 'Related to: Personal vs Work', 'Work goals by business or job', '⚡ Priority', 'Unassigned']) expect(txt).toContain(t);
});
