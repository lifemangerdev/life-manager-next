import { expect, it } from 'vitest';
import { shiftSchedule, scheduleDayMinute } from '@/lib/shiftSchedule';

it('orders midnight dinner after evening activities for an 11 AM day start', () => {
  const times = ['00:00', '18:00', '11:30', '11:00', '02:00', ''];
  expect(times.sort((a, b) => scheduleDayMinute(a, '11:00') - scheduleDayMinute(b, '11:00')))
    .toEqual(['11:00', '11:30', '18:00', '00:00', '02:00', '']);
  expect(scheduleDayMinute('00:00', '04:00')).toBe(1440);
});

it('moves journaling and its end two hours later without editing the ideal', () => {
  const rows = [{ from: '04:30', to: '05:00' }];
  expect(shiftSchedule(rows, '04:00', '06:00')[0]).toMatchObject({ start: 390, end: 420 });
  expect(rows[0]).toEqual({ from: '04:30', to: '05:00' });
});

it('keeps overnight activities and early morning activities in day-start order', () => {
  const rows = [{ from: '02:00', to: '03:00' }, { from: '23:00', to: '01:00' }, { from: '04:00' }, {}];
  const shifted = shiftSchedule(rows, '04:00', '11:00');
  expect(shifted.map((r) => [r.start, r.end])).toEqual([[660, null], [1800, 1920], [1980, 2040], [null, null]]);
});

it('supports earlier starts and rejects incomplete start times', () => {
  expect(shiftSchedule([{ from: '04:30', to: '05:00' }], '04:00', '03:00')[0]).toMatchObject({ start: 210, end: 240 });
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
