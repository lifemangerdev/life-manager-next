// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: {}, me: {} };
const data: Record<string, any[]> = {
  goal: [], todo: [
    { id: 1, text: 'Pay the bill', due: '2026-01-02', status: 'Not started' },
    { id: 2, text: 'Call the bank', due: '2026-01-03', status: 'Not started' },
  ],
};
const store: any = { S, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⭐ one star in ⚠️ Overdue (the same in every mode): starring another moves it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview, OVERDUE_STAR_KEY } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(GoalsOverview, { open: () => {}, key: Math.random() } as any)); }); };
  await draw();
  const sec = () => el.querySelector('section[aria-label=Overdue]') as HTMLElement;
  const star = (n: string) => sec().querySelector(`button[aria-label="Star ${n}"], button[aria-label="Remove the star from ${n}"]`) as HTMLButtonElement;
  expect(star('Pay the bill')).toBeTruthy();
  await act(async () => { star('Pay the bill').click(); });
  await draw();
  const mode = Object.keys(S[OVERDUE_STAR_KEY])[0];
  expect(S[OVERDUE_STAR_KEY][mode]).toBe('t:1');
  await act(async () => { star('Call the bank').click(); });
  await draw();
  expect(S[OVERDUE_STAR_KEY][mode]).toBe('t:2');
  expect(sec().querySelectorAll('.ov-star.on').length).toBe(1);
});

it('⭐ a star set in 👤 Personal mode (before it was one for every mode) shows in 🗂️ All mode too', async () => {
  S.overdueStar = { life: 't:2' };
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open: () => {} } as any)); });
  const on = el.querySelectorAll('section[aria-label=Overdue] .ov-star.on');
  expect(on.length).toBe(1);
  expect(on[0].getAttribute('aria-label')).toBe('Remove the star from Call the bank');
});
