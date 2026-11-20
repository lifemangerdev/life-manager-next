import { expect, it } from 'vitest';
import { moveTodoGoals } from '@/lib/goalTodo';

it('🏷️ a goal of Type Todo moves to the to-do list (and out of 🏔️ Goals) with its details', () => {
  const goals = [{ id: 1, title: 'Clear Paisabazaar debt', kind: 'Todo', by: '2026-12-01', byT: '18:00', area: 'Finance', share: 'Personal', parent: 5, measure: 'Balance is 0', status: 'In progress', why: 'be debt free' }, { id: 5, title: 'Be debt free', kind: 'Goal' }];
  const todos = [{ id: 9, text: 'Call the bank', goal: 1 }];
  expect(moveTodoGoals([goals[1]], todos)).toBeNull();
  const out = moveTodoGoals(goals, todos, 1000)!;
  expect(out.goal.map((g) => g.id)).toEqual([5]);
  const t = out.todo.find((x) => x.fromGoal === 1)!;
  expect(t).toMatchObject({ id: 1000, text: 'Clear Paisabazaar debt', due: '2026-12-01', dueT: '18:00', cat: 'Finance', share: 'Personal', goal: 5, status: 'In progress', why: 'be debt free' });
  expect(t.notes).toContain('Balance is 0');
  expect(t.kind).toBeUndefined();
  expect(out.todo.find((x) => x.id === 9)).toMatchObject({ goal: '', parent: 1000 });
});
