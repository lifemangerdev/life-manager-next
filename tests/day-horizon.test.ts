import { expect, it } from 'vitest';
import { dayHorizon, horizonAt, validHorizon } from '@/lib/dayHorizon';
import { habTimes } from '@/lib/config';

it('shares changed boundaries across midnight and puts exact boundaries in the next period', () => {
  const starts = ['04:30', '08:00', '13:30', '17:00', '22:00', '02:00'];
  expect(validHorizon(starts)).toBe(true);
  expect(horizonAt('00:30', starts)?.label).toBe('Night');
  expect(horizonAt('02:00', starts)?.label).toBe('Late night');
  expect(habTimes({ from: '07:00' }, starts)).toEqual(['🌄 Early morning']);
  expect(habTimes({ from: '08:00' }, starts)).toEqual(['🌅 Morning']);
  expect(habTimes({ todSet: ['🌙 Night'] }, starts)).toEqual(['🌙 Night']);
});

it('rejects duplicate and out-of-order boundaries and reads defaults for older profiles', () => {
  expect(validHorizon(['04:00', '04:00', '12:00', '16:00', '21:00', '00:00'])).toBe(false);
  expect(validHorizon(['04:00', '16:00', '12:00', '06:00', '21:00', '00:00'])).toBe(false);
  expect(dayHorizon()).toEqual(dayHorizon(['bad']));
  expect(horizonAt('24:30')).toBeUndefined();
});
