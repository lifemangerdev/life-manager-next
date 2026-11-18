import { expect, it } from 'vitest';
import { isSchSubRun } from '@/lib/timerCore';

it('☑️ a schedule sub-activity timer gets no time’s up; its activity and other timers do', () => {
  expect(isSchSubRun({ todoId: 'schisub:5:Brush%20teeth', task: 'Morning › Brush teeth' })).toBe(true);
  expect(isSchSubRun({ todoId: 'schi:5', task: 'Morning › Brush teeth' })).toBe(true); // an older one
  expect(isSchSubRun({ todoId: 'schi:5', task: 'Morning' })).toBe(false);
  expect(isSchSubRun({ todoId: '', task: 'Reading' })).toBe(false);
  expect(isSchSubRun(null)).toBe(false);
});
