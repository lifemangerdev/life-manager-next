// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { JournalDailyScheduler } from '@/components/pages/planner';
import { journalClock, journalDailyId } from '@/lib/journal';
import { merge3 } from '@/lib/sync';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn();
const state = { prof: { timeZone: 'Asia/Kolkata' }, jr: [] as any[] };
vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({ S: state, add }),
}));

it('creates a single daily entry at 3:30 a.m. in the configured time zone', async () => {
  const root = createRoot(document.createElement('div'));
  vi.useFakeTimers();
  const before = new Date('2026-12-03T21:59:45Z');
  vi.setSystemTime(before);
  try {
    expect(journalClock(before, state.prof.timeZone)).toEqual({ date: '2026-12-03', started: false });
    await act(async () => root.render(createElement(JournalDailyScheduler)));
    expect(add).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(15_000));
    expect(add).toHaveBeenCalledWith('jr', expect.objectContaining({
      id: journalDailyId('2026-12-04', []), date: '2026-12-04',
    }));
    await act(async () => vi.advanceTimersByTime(60_000));
    expect(add).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
  }
});

it('syncs simultaneous daily creations without reverting writing to the template', () => {
  const date = '2026-12-04';
  const id = journalDailyId(date, []);
  const automatic = { id, date, html: '<p>Template</p>', created: '2026-12-03T22:00:00Z' };
  const written = { ...automatic, html: '<p>My journal</p>', edited: '2026-12-03T22:01:00Z' };
  expect(merge3([], [automatic], [written], 'jr')).toEqual([written]);
  expect(merge3([], [written], [automatic], 'jr')).toEqual([written]);
  const other = { ...written, html: '<p>Notes from my phone</p>', photo: { id: 'phone-photo' } };
  expect(merge3([], [written], [other], 'jr')).toEqual([expect.objectContaining({
    html: '<p>My journal</p><p><br></p><p>Notes from my phone</p>',
    photo: { id: 'phone-photo' },
  })]);
});
