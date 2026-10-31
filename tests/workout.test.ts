import { describe, expect, it } from 'vitest';
import { EVERY_DAY, muscleFamily, onDay, repeatedExercises } from '@/lib/workout';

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

describe('sub-muscles', () => {
  const muscles = [{ id: 1, name: 'Leg' }, { id: 2, name: 'Calves', parent: '1' }, { id: 3, name: 'Soleus', parent: '2' }, { id: 4, name: 'Chest' }];
  it('count under the muscle above them, at any depth', () => {
    expect([...muscleFamily(muscles, 'leg')]).toEqual(['leg', 'calves', 'soleus']);
    expect([...muscleFamily(muscles, 'Calves')]).toEqual(['calves', 'soleus']);
    expect([...muscleFamily(muscles, 'Biceps')]).toEqual(['biceps']);
  });
  it('survive a loop', () => {
    expect(muscleFamily([{ id: 1, name: 'A', parent: '2' }, { id: 2, name: 'B', parent: '1' }], 'A').size).toBe(2);
  });
});
