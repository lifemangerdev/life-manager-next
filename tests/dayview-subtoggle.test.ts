// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schos: [{ id: 1, title: 'Gym', from: '10:00', to: '12:00', rec: 'Daily', sub: [{ t: 'Warm up' }, { t: 'Squats' }] }, { id: 2, title: 'Lunch', from: '13:00', to: '14:00', rec: 'Daily' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🕒 Day view: a checkbox on each block shows or hides its sub-activities (remembered)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (Element.prototype as any).scrollIntoView ||= () => {};
  localStorage.clear();
  localStorage.setItem('lifemgr-sched-day', 'owlself'); localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const tog = el.querySelectorAll('.dayv-subtog input');
  expect(tog.length).toBe(1); // only Gym has sub-activities
  const box = tog[0] as HTMLInputElement;
  expect(box.checked).toBe(true);
  expect(el.querySelector('.dayv-subs')?.textContent).toContain('Squats');
  await act(async () => { box.click(); });
  expect(el.querySelector('.dayv-subs')).toBeNull();
  expect(JSON.parse(localStorage.getItem('lifemgr-dayv-subs') || '{}')).toEqual({ 1: true });
  // ticking it doesn't open the activity
  expect(el.querySelector('.modal')).toBeNull();
});
