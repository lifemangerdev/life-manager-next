// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { daysAgo, today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { tt: [
  { id: 1, date: today(), task: 'Emails', cat: 'Work', start: '09:07', end: '09:52', mins: 45 },
  { id: 2, date: today(), task: 'Call', cat: 'Work', start: '09:30', end: '09:40', mins: 10 },
  { id: 3, date: today(), task: 'Reading', cat: 'Learning', start: '11:00', end: '11:25', mins: 25 },
  { id: 4, date: today(), task: 'Walk', mins: 20 },
  { id: 5, date: daysAgo(1), task: 'Yesterday thing', start: '20:00', end: '21:15' },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('dayBlocks: exact minutes, overlaps side by side', async () => {
  const { dayBlocks } = await import('@/components/pages/timer');
  const { blocks, lanes } = dayBlocks(data.tt, today());
  expect(blocks.map((b) => [b.r.task, b.s, b.e, b.lane])).toEqual([['Emails', 547, 592, 0], ['Call', 570, 580, 1], ['Reading', 660, 685, 0]]);
  expect(lanes).toBe(2);
});

it('⏱️ Time Tracker › 📅 Today and ⏪ Yesterday show time spent to the minute', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { TimeTracker } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(TimeTracker)); });
  const tab = (t: string) => [...el.querySelectorAll('.sub button')].find((b) => b.textContent === t) as HTMLButtonElement;
  await act(async () => { tab('📅 Today').click(); });
  expect(el.querySelectorAll('.tday-b').length).toBe(3);
  expect(el.textContent).toContain('1h 40m'); // 45 + 10 + 25 + 20
  expect(el.textContent).toContain('untracked · 1h 8m'); // 9:52 → 11:00
  expect(el.textContent).toContain('no start time');
  await act(async () => { tab('⏪ Yesterday').click(); });
  expect(el.textContent).toContain('Yesterday thing');
  expect(el.textContent).toContain('1h 15m');
});
