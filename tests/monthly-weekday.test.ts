import { describe, expect, it } from 'vitest';
import { C, isNthWeekday, monthlyLabel } from '@/lib/config';
import { occursOn } from '@/components/pages/planner';

describe('📆 monthly on a weekday of the month', () => {
  it('finds the nth and the last weekday', () => {
    // November 2026: Sundays are the 1st, 8th, 15th, 22nd, 29th
    expect(isNthWeekday(new Date('2026-11-22T12:00'), '4th', 'Sun')).toBe(true);
    expect(isNthWeekday(new Date('2026-11-29T12:00'), '4th', 'Sun')).toBe(false);
    expect(isNthWeekday(new Date('2026-11-29T12:00'), 'Last', 'Sun')).toBe(true);
    expect(isNthWeekday(new Date('2026-11-01T12:00'), '1st', 'Sun')).toBe(true);
  });
  it('a habit or schedule activity on the 4th Sunday happens only then', () => {
    const r = { rec: 'Monthly', mby: 'A weekday of the month', mnth: '4th', mwd: 'Sun' };
    expect(occursOn(r, '2026-11-22')).toBe(true);
    expect(occursOn(r, '2026-11-15')).toBe(false);
    expect(occursOn(r, '2026-12-27')).toBe(true);
    expect(monthlyLabel(r)).toBe('4th Sun of the month');
    // the same date each month, as before
    expect(occursOn({ rec: 'Monthly', start: '2026-01-05' }, '2026-11-05')).toBe(true);
  });
  it('is asked under Monthly in schedules and habits', () => {
    for (const k of ['sch', 'schi', 'hab']) {
      const names = C[k].f.map((x) => x.n);
      expect(names.indexOf('mby')).toBe(names.indexOf('rec') + 1);
      expect(C[k].f.find((x) => x.n === 'mby')!.showWhen).toEqual(['rec', ['Monthly']]);
    }
  });
});
