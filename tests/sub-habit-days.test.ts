import { describe, expect, it } from 'vitest';
import { habDueOn, habSchedule } from '@/components/pages/planner';

const all = [
  { id: 1, name: 'Grooming', rec: 'Weekly', days: ['Sun'] },
  // added when Grooming was still daily: its own copy says Daily
  { id: 2, name: 'Nail cutting', parent: 1, rec: 'Daily', days: [] },
  { id: 3, name: 'Trim beard', parent: 2 },
  { id: 4, name: 'Water plants', rec: 'Weekly', days: ['Sat'] },
];
const SAT = '2026-11-07', SUN = '2026-11-08';

describe('a sub-habit is due when its main habit is', () => {
  it('a weekly-on-Sunday main habit’s sub-habit isn’t due on Saturday, whatever its own old Repeats says', () => {
    expect(habDueOn(all[1], SAT, all)).toBe(false);
    expect(habDueOn(all[1], SUN, all)).toBe(true);
    // and a sub-habit of a sub-habit
    expect(habDueOn(all[2], SAT, all)).toBe(false);
    expect(habDueOn(all[2], SUN, all)).toBe(true);
    expect(habSchedule(all[1], all).rec).toBe('Weekly');
  });
  it('a main habit keeps its own schedule', () => {
    expect(habDueOn(all[3], SAT, all)).toBe(true);
    expect(habDueOn(all[3], SUN, all)).toBe(false);
    expect(habDueOn(all[0], SUN, all)).toBe(true);
  });
});
