import { expect, it } from 'vitest';
import { shiftSchedule } from '@/lib/shiftSchedule';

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
