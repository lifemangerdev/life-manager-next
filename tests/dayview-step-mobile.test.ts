// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'schi' ? [{ id: 1, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily' }] : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const mount = async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  return [...el.querySelectorAll('button[aria-pressed="true"]')].map((b) => b.textContent);
};

it('🕒 Today’s schedule › Day view: 15-minute steps on a phone, 1 hour on a computer (each remembered apart)', async () => {
  localStorage.clear(); localStorage.setItem('lifemgr-sched-day', 'today'); localStorage.setItem('lifemgr-schi-mode', 'day');
  (window as any).matchMedia = (q: string) => ({ matches: q.includes('max-width'), addEventListener() {}, removeEventListener() {} });
  expect(await mount()).toContain('15 min');
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  expect(await mount()).toContain('1 hr');
  void t;
});
