// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schos: [{ id: 1, title: 'Pre-workout meal', from: '10:00', to: '10:30', rec: 'Daily' }, { id: 2, title: 'Gym', from: '10:30', to: '11:45', rec: 'Daily' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🕒 Day view: each activity shows its duration in brackets after its time', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (Element.prototype as any).scrollIntoView ||= () => {};
  localStorage.setItem('lifemgr-sched-day', 'owlself'); localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const t = el.textContent || '';
  expect(t).toMatch(/10:00 am ~ 10:30 am \(30m\)/i);
  expect(t).toMatch(/10:30 am ~ 11:45 am \(1h 15m\)/i);
});
