import { expect, it, vi } from 'vitest';
import { scheduleMainTimerMatches, scheduleTimerMatches, schSubLink, stopTimer } from '../lib/timerCore';

const activity = { id: 1, title: 'Gym' };
it('shows a running main timer only on its own schedule activity', () => {
  expect(scheduleMainTimerMatches({ todoId: 'scho:1', task: 'Gym' }, 'scho', activity)).toBe(true);
  expect(scheduleMainTimerMatches({ todoId: 'scho:1', task: 'Gym' }, 'schi', activity)).toBe(false);
  expect(scheduleMainTimerMatches({ todoId: 'scho:1', task: 'Gym › Warm up' }, 'scho', activity)).toBe(false);
  expect(scheduleMainTimerMatches({ todoId: schSubLink('scho', activity, 'Warm up') }, 'scho', activity)).toBe(false);
});
it('matches an activity and its running sub-activity, in the correct schedule', () => {
  const run = { todoId: 'sch:1', task: 'Gym › Warm up' };
  expect(scheduleTimerMatches(run, 'sch', activity)).toBe(true);
  expect(scheduleTimerMatches(run, 'sch', activity, 'Warm up')).toBe(true);
  expect(scheduleTimerMatches(run, 'sch', activity, 'Weights')).toBe(false);
  expect(scheduleTimerMatches(run, 'schi', activity)).toBe(false);
  expect(scheduleTimerMatches(run, 'sch', { ...activity, id: 2 })).toBe(false);
  expect(scheduleTimerMatches(null, 'sch', activity)).toBe(false);
});
it('supports explicit sub-activity links and saves elapsed time when stopped', () => {
  const run = { todoId: schSubLink('schi', activity, 'Warm up'), task: 'Gym › Warm up', cat: 'Health', start: new Date(Date.now() - 120000).toISOString() };
  expect(scheduleTimerMatches(run, 'schi', activity)).toBe(true);
  expect(scheduleTimerMatches(run, 'schi', activity, 'Warm up')).toBe(true);
  const add = vi.fn(), setKey = vi.fn();
  stopTimer(run, add, setKey);
  expect(add).toHaveBeenCalledWith('tt', expect.objectContaining({ todoId: run.todoId, mins: 2 }));
  expect(setKey).toHaveBeenCalledWith('ttRun', null);
});
