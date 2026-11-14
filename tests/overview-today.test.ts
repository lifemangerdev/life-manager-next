// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const data: Record<string, any[]> = {
  schi: [
    { id: 1, title: 'Breakfast', from: '07:00', to: '07:30', rec: 'Daily' },
    { id: 2, title: 'Wake up', from: '04:00', to: '04:30', rec: 'Daily' },
    { id: 3, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', skip: [t] },
    { id: 4, title: 'Read', from: '21:00', to: '22:00', rec: 'Daily', times: { [t]: { from: '05:00', to: '05:30' } } },
  ],
  todo: [{ id: 10, text: 'Pay rent', due: t, status: 'Not started' }, { id: 11, text: 'Later task', due: '2099-01-01', status: 'Not started' }],
  goal: [{ id: 20, title: 'Finish course', by: t, status: 'In progress' }],
  bud: [{ id: 30, name: 'Milk', important: true, urgent: true, stock: false }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Overview: today’s schedule on the left (today’s times, in order, without removed ones); today’s goals, tasks and Buy ASAP on the right', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Home } = await import('@/components/pages/home');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Home)); });
  const left = el.querySelector('.ov-today > .ov-sched')!, right = el.querySelector('.ov-today > .ov-today-r')!;
  expect([...left.querySelectorAll('.ov-sched-t')].map((x) => x.textContent?.replace(/ · now$/, ''))).toEqual(['Wake up', 'Read', 'Breakfast']);
  expect(right.textContent).toContain('📅 TODAY');
  expect(right.textContent).toContain('Pay rent');
  expect(right.textContent).toContain('Finish course');
  expect(right.textContent).not.toContain('Later task');
  expect(right.textContent).toContain('⚡ Buy ASAP');
  expect(right.textContent).toContain('Milk');
  expect(right.textContent).not.toContain('🌟 Vision');
  expect(el.textContent).not.toContain('Needs you today');
  expect(el.textContent).not.toContain('Weekly review');
});
