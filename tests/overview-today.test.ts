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
  hab: [{ id: 40, name: 'Meditate', from: '05:30', rec: 'Daily', log: { [t]: 1 } }, { id: 41, name: 'Journal', from: '22:00', rec: 'Daily' }],
  wp: [{ id: 50, day: 'Every day', ex: 'Plank', phase: 'Core' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Overview, two by two: weather | overdue, today’s tasks and goals, Buy ASAP · today’s schedule | habit tracker · diet | workout', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Home } = await import('@/components/pages/home');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Home)); });
  // two by two: weather | overdue, today, Buy ASAP · schedule | habits · diet | workout
  // two columns (no shared rows): weather, schedule, diet | today's goals and tasks, habits, workout; read 1–6 by their order
  const cols = [...el.querySelector('.ov-grid')!.children];
  expect(cols.length).toBe(2);
  const cells = [...el.querySelectorAll('.ov-grid .ov-cell')].sort((a, b) => +(a as HTMLElement).style.order - +(b as HTMLElement).style.order);
  expect(cells.length).toBe(8);
  // 7 · 8: today's grooming | active problems
  expect(cells[6].textContent).toContain('Today’s grooming');
  expect(cells[7].textContent).toContain('Active problems');
  const right = cells[1], left = cells[2];
  expect(right.textContent).toContain('⚠️ OVERDUE');
  expect(cells[3].textContent).toContain('🔁 Habit tracker');
  expect(cells[3].textContent).toContain('1 of 2 done');
  expect([...cells[3].querySelectorAll('.ov-sched-t')].map((x) => x.textContent)).toEqual(['Meditate', 'Journal']);
  expect(cells[4].textContent).toContain('Today’s diet');
  expect(cells[5].textContent).toContain('Today’s workout plan');
  expect(cells[5].textContent).toContain('Plank');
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
