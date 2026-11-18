// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const S: any = { prof: {}, me: {} };
const data: Record<string, any[]> = {
  goal: [{ id: 1, title: 'Goal today', by: T, status: 'In progress', why: 'x' }],
  todo: [{ id: 3, text: 'Task today', due: T, why: 'x' }, { id: 5, text: 'Task later', due: '2099-01-01', why: 'x' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off' }) }));

it('⭐ one star in 📅 Today: starring another moves it; starring it again clears it; other sections have none', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(GoalsOverview, { open: () => {}, key: JSON.stringify(S.todayStar || null) } as any)); }); };
  await draw();
  const todaySec = () => el.querySelector('section[aria-label="Today"]') as HTMLElement;
  expect(todaySec().querySelectorAll('.ov-star')).toHaveLength(2);
  expect(el.querySelectorAll('.ov-star')).toHaveLength(2); // only in Today
  const star = (name: string) => [...todaySec().querySelectorAll('.ov-star')].find((b) => (b.getAttribute('aria-label') || '').includes(name)) as HTMLButtonElement;
  await act(async () => { star('Goal today').click(); }); await draw();
  expect(S.todayStar).toEqual({ date: T, key: 'g:1' });
  expect(todaySec().querySelectorAll('.ov-starred')).toHaveLength(1);
  await act(async () => { star('Task today').click(); }); await draw();
  expect(S.todayStar).toEqual({ date: T, key: 't:3' });
  expect(todaySec().querySelectorAll('.ov-star.on')).toHaveLength(1);
  await act(async () => { star('Task today').click(); }); await draw();
  expect(S.todayStar).toBeNull();
});
