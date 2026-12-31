// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
// Wake up moved to 9:00 for today only; the ideal list must still start with it at 4:00
const rows = [
  { id: 1, title: 'Breakfast', from: '07:00', to: '07:30', rec: 'Daily' },
  { id: 2, title: 'Wake up', from: '04:00', to: '04:30', rec: 'Daily', times: { [t]: { from: '09:00', to: '09:30' } } },
  { id: 3, title: 'Read', from: '00:30', to: '01:00', rec: 'Daily' },
  { id: 4, title: 'Gym', from: '05:00', to: '06:00', rec: 'Daily' },
];
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'scha' ? rows : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✨ Ideal schedule lists Wake up (4 AM) first and the rest in time order, whatever today’s times are', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'assist'); localStorage.setItem('lifemgr-view-schi', 'table'); localStorage.setItem('lifemgr-schi-mode', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const order = [...el.querySelectorAll('tbody tr')].map((tr) => tr.textContent || '').map((x) => ['Wake up', 'Gym', 'Breakfast', 'Read'].find((n) => x.includes(n))).filter(Boolean);
  expect(order).toEqual(['Wake up', 'Gym', 'Breakfast', 'Read']);
});
