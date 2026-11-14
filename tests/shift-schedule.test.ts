import { expect, it } from 'vitest';
import { shiftSchedule, scheduleDayMinute, dayStartOf, shiftClock } from '@/lib/shiftSchedule';

it('orders midnight dinner after evening activities for an 11 AM day start', () => {
  const times = ['00:00', '18:00', '11:30', '11:00', '02:00', ''];
  expect(times.sort((a, b) => scheduleDayMinute(a, '11:00') - scheduleDayMinute(b, '11:00')))
    .toEqual(['11:00', '11:30', '18:00', '00:00', '02:00', '']);
  expect(scheduleDayMinute('00:00', '04:00')).toBe(1440);
});

it('moves the first activity (journaling) to the actual day start, keeping its length, without editing the ideal', () => {
  const rows = [{ from: '04:30', to: '05:00' }];
  expect(shiftSchedule(rows, '04:00', '06:00')[0]).toMatchObject({ start: 360, end: 390 });
  expect(rows[0]).toEqual({ from: '04:30', to: '05:00' });
});

it('keeps overnight activities and early morning activities in day-start order', () => {
  const rows = [{ from: '02:00', to: '03:00' }, { from: '23:00', to: '01:00' }, { from: '04:00' }, {}];
  const shifted = shiftSchedule(rows, '04:00', '11:00');
  expect(shifted.map((r) => [r.start, r.end])).toEqual([[660, null], [1800, 1920], [1980, 2040], [null, null]]);
});

it('supports earlier starts and rejects incomplete start times', () => {
  expect(shiftSchedule([{ from: '04:30', to: '05:00' }], '04:00', '03:00')[0]).toMatchObject({ start: 180, end: 210 });
  expect(shiftSchedule([], '04:00', '')).toEqual([]);
});

it('the Shifted day view does not ask for a date: it shifts today', async () => {
  const { readFileSync } = await import('fs');
  const src = readFileSync('components/pages/planner.tsx', 'utf8');
  const view = src.slice(src.indexOf('function ShiftedIdealDay'), src.indexOf('/** "Ideal schedule on?"'));
  expect(view).not.toContain('type="date"');
  expect(view).not.toContain('Shifted schedule date');
  expect(src).toMatch(/function useIdealDayShift\(\) \{[\s\S]*?const day = today\(\);/);
});

it('Wake up stays first when the ideal day start is set later than it', () => {
  const rows = [{ title: 'Breakfast', from: '07:00', to: '07:30' }, { title: 'Wake up', from: '04:00', to: '04:30' }, { title: 'Sleep', from: '22:00', to: '04:00' }, { title: 'Read', from: '00:30', to: '01:00' }];
  expect(dayStartOf(rows, '05:00')).toBe('04:00');
  // no shift: Wake up first, after-midnight reading last
  expect(shiftSchedule(rows, '05:00', '05:00').map((x) => x.row.title)).toEqual(['Wake up', 'Breakfast', 'Sleep', 'Read']);
  // actual day start 9:00: Wake up moves to 9:00 and the rest by the same 5 hours
  const shifted = shiftSchedule(rows, '05:00', '09:00');
  expect(shifted.map((x) => [x.row.title, x.start])).toEqual([['Wake up', 9 * 60], ['Breakfast', 12 * 60], ['Sleep', 27 * 60], ['Read', 29 * 60 + 30]]);
  expect(shiftClock('04:00', '04:00', '09:00')).toBe('09:00');
  // no Wake up activity: the first activity at or after the ideal day start
  expect(dayStartOf([{ title: 'Gym', from: '06:00' }], '05:00')).toBe('06:00');
  expect(dayStartOf([], '05:00')).toBe('05:00');
});

it('with no Wake up, the first activity at or after the ideal day start moves to the actual start', () => {
  const rows = [{ title: 'Gym', from: '06:00', to: '07:00' }, { title: 'Walk', from: '05:30', to: '06:00' }, { title: 'Read', from: '01:00', to: '01:30' }];
  expect(dayStartOf(rows, '04:00')).toBe('05:30');
  expect(shiftSchedule(rows, '04:00', '09:00').map((x) => [x.row.title, x.start])).toEqual([['Walk', 9 * 60], ['Gym', 9 * 60 + 30], ['Read', 28 * 60 + 30]]);
});

it('the ideal schedule list and the Shifted day table shift from today\'s first activity', async () => {
  const { readFileSync } = await import('fs');
  const src = readFileSync('components/pages/planner.tsx', 'utf8');
  expect(src).toContain("const orderStart = dayStartOf(list('schi').filter((r: any) => occursOn(r, today())), shift.base || '04:00');");
  expect(src).toContain("shiftSchedule(list('schi'), shift.base, shift.actual, orderStart)");
  expect(src).toContain("timeOrder={{ field: 'from', start: shifted ? shift.actual : orderStart }}");
  expect(src).toContain('<ShiftedIdealDay only={mine} shift={shift} first={orderStart} />');
});
