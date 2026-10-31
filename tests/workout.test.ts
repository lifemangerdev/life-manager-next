import { describe, expect, it } from 'vitest';
import { EVERY_DAY, fitnessCategory, muscleFamily, muscleHeat, onDay, repeatedExercises, workoutOn } from '@/lib/workout';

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

describe('muscle balance', () => {
  const muscles = [{ id: 1, name: 'Leg' }, { id: 2, name: 'Calves', parent: '1' }, { id: 4, name: 'Chest' }];
  const days = ['Mon', 'Tue'];
  it('adds sets up under the main muscle, on each day, and shows muscles left out', () => {
    const r = muscleHeat([{ day: 'Mon', ex: 'Raise', mus: 'Calves', sets: 3 }, { day: 'Mon', ex: 'Squat', mus: 'Leg', sets: 2 }, { day: 'Every day', ex: 'Walk', mus: 'Leg' }, { day: 'Mon', ex: 'Twist', mus: 'Core' }], muscles, days);
    expect(r[0]).toEqual({ name: 'Leg', byDay: { Mon: 6, Tue: 1 }, total: 7 });
    expect(r.map((x) => x.name)).toEqual(['Leg', 'Core', 'Chest']);
    expect(r[2].total).toBe(0);
  });
  it('leaves out rows with no muscle', () => {
    expect(muscleHeat([{ day: 'Mon', ex: 'Stretch' }], [], days)).toEqual([]);
  });
});
describe('the workout on the calendar', () => {
  it('follows the weekday, warm-up and cool-down included, from today on', () => {
    const rows = [{ day: 'Mon', ex: 'Squat' }, { day: 'Tue', ex: 'Row' }, { day: 'Every day', ex: 'Warm up' }, { day: 'Cool down', ex: 'Stretch' }];
    expect(workoutOn('2026-11-02', 'Mon', rows, '2026-10-31')).toEqual(['Squat', 'Warm up', 'Stretch']);
    expect(workoutOn('2026-10-26', 'Mon', rows, '2026-10-31')).toEqual([]);
  });
});

describe('timing an exercise', () => {
  it('goes under your fitness area, whatever it is called', () => {
    expect(fitnessCategory(['Work', 'Physical Fitness', 'Health'])).toBe('Physical Fitness');
    expect(fitnessCategory(['Work', 'Health'])).toBe('Health');
    expect(fitnessCategory(['Work'])).toBe('Other');
  });
});
