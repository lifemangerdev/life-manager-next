import { expect, it } from 'vitest';
import { activities, applyToSchedules, delegationCounts, timerDelegatable } from '../lib/activityList';

it('saves delegatability on matching main and sub activities and can clear it', () => {
  const lists = { sch: [{ id: 1, title: 'Cooking', sub: [{ t: 'Cleaning', d: true }] }], schi: [{ id: 2, title: 'Cleaning' }] };
  const ch = { name: 'Cleaning', photo: null, mins: null, delegatable: true };
  const changed = applyToSchedules(lists, 'cleaning', ch, () => null, null);
  expect(changed.sch[0].sub[0]).toMatchObject({ delegatable: true, d: true });
  expect(changed.schi[0].delegatable).toBe(true);
  expect(activities(changed).find((a) => a.key === 'cleaning')?.delegatable).toBe(true);
  const cleared = applyToSchedules(changed, 'cleaning', { ...ch, delegatable: false }, () => null, null);
  expect(cleared.sch[0].sub[0].delegatable).toBe(false);
  expect(cleared.schi[0].delegatable).toBe(false);
});
it('classifies linked timers by their own activity, including parent-linked steps', () => {
  const rows: Record<string, any[]> = { sch: [{ id: 1, title: 'Routine', delegatable: false, sub: [{ t: 'Clean up', delegatable: true }] }], hab: [{ id: 2, name: 'Laundry', delegatable: true }] };
  const list = (k: string) => rows[k] || [];
  expect(timerDelegatable({ todoId: 'sch:1', task: 'Routine' }, list)).toBe(false);
  expect(timerDelegatable({ todoId: 'sch:1', task: 'Routine › Clean up' }, list)).toBe(true);
  expect(timerDelegatable({ todoId: 'schsub:1:Clean%20up' }, list)).toBe(true);
  expect(timerDelegatable({ todoId: 'hab:2' }, list)).toBe(true);
  expect(timerDelegatable({ task: 'Laundry' }, list)).toBe(true);
  expect(timerDelegatable({ todoId: 'sch:99' }, list)).toBe(false);
  expect(delegationCounts([{}, { delegatable: true }, { delegatable: false }])).toEqual({ Delegatable: 1, 'Non-delegatable': 2 });
});
