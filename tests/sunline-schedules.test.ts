// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, weatherLoc: { name: 'New Delhi', lat: 28.61, lon: 77.21 } }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🌅 sunrise and sunset show on the Ideal schedule in both its Activities and Day views, and on the Current schedule', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { ScheduleIdeal, ScheduleWeek } = await import('@/components/pages/planner');
  for (const mode of ['list', 'day']) {
    localStorage.setItem('lifemgr-schi-mode', mode);
    const el = document.createElement('div'); document.body.append(el);
    const root = createRoot(el);
    await act(async () => { root.render(h(ScheduleIdeal)); });
    expect(el.textContent, mode).toContain('Sunrise');
    expect(el.textContent, mode).toContain('Sunset');
    await act(async () => { root.unmount(); });
  }
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleWeek)); });
  expect(el.textContent).toContain('Sunrise');
});
