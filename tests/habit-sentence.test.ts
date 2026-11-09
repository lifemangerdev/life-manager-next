import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { habitSentence } from '@/components/pages/planner';

it('a habit reads as one sentence in the tracker, each part only when set', () => {
  const h = { name: 'Meditation', after: 'Brushing teeth', before: 'Breakfast', from: '07:00', minDur: 10, why: 'to stay calm' };
  const line = habitSentence(h, 'Bedroom');
  expect(line).toMatch(/^Do Meditation after Brushing teeth before Breakfast at .+ for .*10.* in Bedroom to stay calm$/);
  expect(habitSentence({ name: 'Read', why: 'learn' })).toBe('Do Read to learn');
  expect(habitSentence({ name: 'Walk' })).toBe('');
  const listed = C.hab.sections!.flatMap(([, ns]) => ns);
  for (const n of ['why', 'plc', 'after', 'before']) expect(listed).toContain(n);
});
