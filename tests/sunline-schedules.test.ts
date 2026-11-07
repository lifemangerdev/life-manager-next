// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const act1 = { id: 1, title: 'Morning walk', from: '05:30', to: '06:00', rec: 'Daily' }, act2 = { id: 2, title: 'Work', from: '09:00', to: '17:00', rec: 'Daily' }, act3 = { id: 3, title: 'Dinner', from: '20:00', to: '20:30', rec: 'Daily' };
const store: any = { S: { prof: {}, weatherLoc: { name: 'New Delhi', lat: 28.61, lon: 77.21 } }, list: (k: string) => (k === 'sch' || k === 'schi' ? [act1, act2, act3] : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🌅 / 🌇 are lines between the activities, at their times, in both schedules (and a line over the Ideal Day view)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sch', 'table'); localStorage.setItem('lifemgr-view-schi', 'table');
  const { ScheduleIdeal, ScheduleWeek } = await import('@/components/pages/planner');
  for (const [name, C] of [['current', ScheduleWeek], ['ideal', ScheduleIdeal]] as const) {
    localStorage.setItem('lifemgr-schi-mode', 'list');
    const el = document.createElement('div'); document.body.append(el);
    const root = createRoot(el);
    await act(async () => { root.render(h(C as any)); });
    const rows = [...el.querySelectorAll('tbody tr')].map((tr) => tr.textContent || '');
    const at = (re: RegExp) => rows.findIndex((t) => re.test(t));
    // walk (5:30) · sunrise · work (9:00) … sunset · dinner (20:00)
    expect(at(/Sunrise ·/), name).toBeGreaterThan(at(/Morning walk/));
    expect(at(/Sunrise ·/), name).toBeLessThan(at(/Work/));
    expect(at(/Sunset ·/), name).toBeLessThan(at(/Dinner/));
    await act(async () => { root.unmount(); });
  }
  localStorage.setItem('lifemgr-schi-mode', 'day');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  expect(el.textContent).toContain('Sunrise');
});
