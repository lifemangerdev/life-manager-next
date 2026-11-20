// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(Element.prototype as any).scrollIntoView = () => {};
const data: Record<string, any[]> = {
  schi: [],
  scho: [{ id: 7, title: 'Morning routine', from: '10:00', to: '11:30', rec: 'Daily', sub: [{ t: 'Brush' }, { t: 'Stretch', d: true }] }],
};
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🗓️ a Day-view block opens (night owl too) and shows its sub-activities', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owl'); localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const card = [...el.querySelectorAll('.dayv-card')].find((c) => /Morning routine/.test(c.textContent || '')) as HTMLElement;
  expect(card).toBeTruthy();
  expect(card.querySelector('.dayv-subs')?.textContent).toContain('Brush');
  await act(async () => { card.click(); });
  expect(document.body.textContent).toContain('☑️ Sub-activities');
  expect(document.body.textContent).toContain('Ideal schedule (night owl)');
});
