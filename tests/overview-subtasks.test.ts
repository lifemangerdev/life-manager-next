// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today(), past = '2020-01-01';
const data: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Bring back all pending last tiffin from unactive customers', due: past, status: 'Not started' },
    { id: 2, text: 'Tiffin from Arpit', parent: 1, status: 'Not started' },
    { id: 3, text: 'Tiffin from Saksham', parent: 1, due: past, status: 'Not started' },
    { id: 4, text: 'Tiffin from Sumit', parent: 1, due: t, status: 'Not started' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏔️ Vision and Goals › All: sub-tasks sit under their task behind ▸ / ▾, in Overdue and Today too', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open() {} })); });
  const overdue = el.querySelector('section[aria-label="Overdue"]') as HTMLElement;
  const todaySec = el.querySelector('section[aria-label="Today"]') as HTMLElement;
  expect(overdue.textContent).toContain('Bring back all pending last tiffin');
  // folded: its sub-tasks aren't listed on their own
  expect(overdue.textContent).not.toContain('Tiffin from Saksham');
  expect(overdue.textContent).not.toContain('Tiffin from Arpit');
  // one due today is in Today, not under the overdue task
  expect(todaySec.textContent).toContain('Tiffin from Sumit');
  const fold = overdue.querySelector('.ov-fold') as HTMLButtonElement;
  expect(fold.textContent).toBe('▸');
  await act(async () => { fold.click(); });
  const subs = [...overdue.querySelectorAll('li.ov-sub')].map((li) => li.textContent || '');
  expect(subs.some((x) => x.includes('Tiffin from Arpit'))).toBe(true);
  expect(subs.some((x) => x.includes('Tiffin from Saksham'))).toBe(true);
  expect(subs.some((x) => x.includes('Tiffin from Sumit'))).toBe(false);
  expect((overdue.querySelector('li.ov-sub') as HTMLElement).style.paddingLeft).toBe('28px');
});
