// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }],
  scho: [{ id: 2, title: 'Late breakfast', from: '10:30', to: '11:00', rec: 'Daily' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🦉 Ideal schedule (night owl): its own tab and list, beside ✨ Ideal schedule (early morning)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owl'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-scho', 'table');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.scho.f.map((f) => f.n)).toEqual(C.schi.f.map((f) => f.n));
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const tabs = [...el.querySelectorAll('.sched-which button')].map((b) => b.textContent);
  expect(tabs.slice(0, 3)).toEqual(['✨ Ideal schedule (all)', '✨ Ideal schedule (early morning)', '🦉 Ideal schedule (night owl)']);
  expect(el.textContent).toContain('Late breakfast');
  expect(el.textContent).not.toContain('Wake up');
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /early morning/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Wake up');
  expect(el.textContent).not.toContain('Late breakfast');
});
