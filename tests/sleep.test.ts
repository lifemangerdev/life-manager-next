// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { avgClock, isSleepEntry, nights, sleepReport, sleeps } from '@/lib/sleep';

const T = '2026-11-18';
const tt = [
  { id: 1, date: '2026-11-17', task: 'Sleep', cat: 'Sleep', start: '23:30', end: '06:30', mins: 420 },
  { id: 2, date: '2026-11-16', task: 'Sleep', cat: 'Sleep', start: '00:30', end: '06:00', mins: 330 },
  { id: 3, date: '2026-11-17', task: 'Power nap', cat: 'Health', start: '14:00', end: '14:20', mins: 20 },
  { id: 4, date: '2026-11-17', task: 'Reading', cat: 'Study', start: '21:00', end: '22:00', mins: 60 },
];

it('😴 sleep entries: by category or name; a night is filed under the morning you woke; short day ones are naps', () => {
  expect(tt.filter(isSleepEntry).map((r) => r.id)).toEqual([1, 2, 3]);
  const s = sleeps(tt);
  expect(s.find((x) => x.id === 1)).toMatchObject({ wake: T, bed: 23 * 60 + 30, up: 6 * 60 + 30, nap: false });
  expect(s.find((x) => x.id === 3)).toMatchObject({ nap: true });
  expect(nights(s).map((n) => n.wake)).toEqual([T, '2026-11-16']);
  // 11:30 PM and 12:30 AM average to midnight, not noon
  expect(avgClock([23 * 60 + 30, 30])).toBe(0);
});

it('📊 the report: last night, averages, debt against the goal, naps', () => {
  const r = sleepReport(tt, T, 8);
  expect(r.last).toMatchObject({ wake: T, mins: 420 });
  expect(r.avgWeek).toBe(375);
  expect(r.debtWeek).toBe((480 - 420) + (480 - 330));
  expect(r.naps).toEqual({ count: 1, mins: 20 });
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: (k: string) => (k === 'tt' ? tt.map((r) => ({ ...r, date: r.date === '2026-11-17' ? new Date(Date.now() - 864e5).toISOString().slice(0, 10) : new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10) })) : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off', photos: [] }), usePhotos: () => [] }));

it('🏋️ Physical has a 😴 Sleep tab with the analysis', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Physical } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Physical)); });
  const tab = [...el.querySelectorAll('[role=tab], .sub button')].find((b) => /Sleep/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  expect(el.textContent).toContain('Last night');
  expect(el.textContent).toContain('Usual bedtime');
  expect(el.querySelectorAll('.sleep-tbl tbody tr').length).toBe(2);
});
