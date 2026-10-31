import { describe, expect, it } from 'vitest';
import { EVERY_DAY, onDay, repeatedExercises } from '@/lib/workout';

describe('every-day exercises', () => {
  it('count on each day', () => {
    expect(onDay({ day: EVERY_DAY }, 'Mon')).toBe(true);
    expect(onDay({ day: 'Tue' }, 'Mon')).toBe(false);
  });
  it('spots one entered on three or more days', () => {
    const rows = [{ day: 'Mon', ex: 'Warm up' }, { day: 'Tue', ex: 'warm up ' }, { day: 'Wed', ex: 'Warm up' }, { day: 'Mon', ex: 'Squat' }, { day: 'Thu', ex: 'Squat' }, { day: EVERY_DAY, ex: 'Stretch' }];
    expect(repeatedExercises(rows).map((x) => [x.name, x.days])).toEqual([['Warm up', 3]]);
  });
  it('needs different days, not repeats on one', () => {
    expect(repeatedExercises([{ day: 'Mon', ex: 'Plank' }, { day: 'Mon', ex: 'Plank' }, { day: 'Mon', ex: 'Plank' }])).toEqual([]);
  });
});
