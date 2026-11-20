// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const patches: any[] = [];
const rows: Record<string, any[]> = { schi: [{ id: 1, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', cat: 'Health', sub: [{ t: 'Warm up' }] }] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✓ the ideal list ticks only in its Yesterday and Today tabs', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'ideal'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-schi', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role=tablist][aria-label=Day] button')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/^All/).click(); });
  // All: no done tick, sub-activities can't be ticked, but ▶ stays
  expect(el.querySelector('.done-ck, .three-tick, .ttick')).toBeNull();
  expect(el.querySelector('.chk-cyc')).toBeNull();
  expect(el.querySelector('button[aria-label="Start timer for Warm up"]')).toBeTruthy();
  await act(async () => { tab(/Today/).click(); });
  expect(el.querySelector('.chk-cyc')).toBeTruthy();
});
