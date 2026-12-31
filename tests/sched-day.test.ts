import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { changedOn, endAfter, onDay, spanOf, withDayTimes } from '@/lib/schedDay';
import { NAV } from '@/lib/config';
import { parseRoute } from '@/lib/slug';

const gym = { id: 1, title: 'Gym', from: '09:00', to: '10:00' };

it("a day's own start and end change only that day", () => {
  const times = withDayTimes(gym, '2026-11-14', '11:00', '12:30', '2026-11-14');
  const r = { ...gym, times };
  expect(onDay(r, '2026-11-14')).toMatchObject({ from: '11:00', to: '12:30' });
  expect(onDay(r, '2026-11-15')).toMatchObject({ from: '09:00', to: '10:00' });
  expect(changedOn(r, '2026-11-14')).toBe(true);
  // back to the ideal times: the day's entry goes
  expect(withDayTimes(r, '2026-11-14', '09:00', '10:00', '2026-11-14')).toEqual({});
  // a week-old day is dropped
  expect(withDayTimes({ ...gym, times: { '2026-11-01': { from: '08:00', to: '09:00' } } }, '2026-11-14', '11:00', '12:00', '2026-11-14')).toEqual({ '2026-11-14': { from: '11:00', to: '12:00' } });
});

it('duration: from start to end (past midnight too), and an end from a duration', () => {
  expect(spanOf('09:00', '10:30')).toBe(90);
  expect(spanOf('23:00', '01:00')).toBe(120);
  expect(spanOf('09:00', '')).toBe(null);
  expect(endAfter('09:00', 45)).toBe('09:45');
  expect(endAfter('23:30', 60)).toBe('00:30');
});

it('Schedule is one page: Ideal, Today’s and Tomorrow’s schedule tabs; Current schedule and Shifted day are gone', () => {
  expect(NAV.find((n) => n.k === 'sched')!.subs).toEqual([{ k: 'ideal', t: 'Schedule' }]);
  expect(parseRoute('/schedule/current-schedule')).toEqual({ tab: 'sched', sub: 'ideal' });
  expect(parseRoute('/schedule/ideal-schedule')).toEqual({ tab: 'sched', sub: 'ideal' });
  const src = readFileSync('components/pages/planner.tsx', 'utf8');
  expect(src).toContain("[['ov', '🗺️ Overview'], ['both', '✨ Ideal schedule (all)'], ['ideal', '✨ Ideal schedule (early morning)'], ['owl', '🦉 Ideal schedule (night owl)'], ['assist', '✨ Ideal schedule (early morning) (assisted)'], ['self', '✨ Ideal schedule (early morning) (self-dependent)'], ['owlself', '🦉 Ideal schedule (night owl) (self-dependent)'], ['shiftself', '🌙 Ideal schedule (night shift) (self-dependent)'], ['temp', '⏱️ Temporary schedule'], ['today', '📅 Today’s schedule'], ['tomorrow', '🌅 Tomorrow’s schedule'], ['set', '⚙️ Settings']");
  expect(src).not.toContain('Shifted day');
  expect(src).toContain('export const HIDDEN_SCHED_TABS = new Set([\'ideal\', \'owl\']);');
  expect(src).toContain('<DayTimeCell k={tk} r={x} date={date} />');
  expect(src).toContain("export const activeSched = (prof?: any): 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' => (prof?.schedOn === 'owl' ? 'scho' : prof?.schedOn === 'assist' ? 'scha' : prof?.schedOn === 'self' ? 'schs' : prof?.schedOn === 'owlself' ? 'schos' : prof?.schedOn === 'shiftself' ? 'schsn' : prof?.schedOn === 'temp' ? 'scht' : 'schi');"); // never the retired Current schedule
});
