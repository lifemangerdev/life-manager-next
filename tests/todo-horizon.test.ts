import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { horizonFor } from '@/components/pages/planner';

it('a task’s time horizon follows its due date', () => {
  const t = '2026-11-09';
  expect(horizonFor('', t)).toBe('');
  expect(horizonFor('2026-11-01', t)).toBe('1 day');
  expect(horizonFor('2026-11-10', t)).toBe('1 day');
  expect(horizonFor('2026-11-14', t)).toBe('1 week');
  expect(horizonFor('2026-12-05', t)).toBe('1 month');
  expect(horizonFor('2027-01-20', t)).toBe('1 quarter');
  expect(horizonFor('2027-08-01', t)).toBe('1 year');
  expect(horizonFor('2029-01-01', t)).toBe('3 years');
  expect(horizonFor('2031-06-01', t)).toBe('5 years');
  expect(horizonFor('2035-01-01', t)).toBe('10 years');
  expect(horizonFor('2050-01-01', t)).toBe('Lifetime');
  for (const h of ['1 hour', '1 day', '1 week', '1 month', '1 quarter', '1 year', '3 years', '5 years', '10 years', 'Lifetime']) expect(C.todo.f.find((f) => f.n === 'horizon')!.o).toContain(h);
});
it('💭 Reason, why? is asked in Main', () => {
  expect(C.todo.sections![0][1]).toContain('why');
  expect(C.todo.sections!.slice(1).flatMap(([, ns]) => ns)).not.toContain('why');
});
