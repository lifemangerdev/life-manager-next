import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { habitSentence } from '@/components/pages/planner';

it('a habit reads as one sentence in the tracker, each part only when set', () => {
  const h = { name: 'Meditation', after: 'Brushing teeth', before: 'Breakfast', from: '07:00', minDur: 10, why: 'to stay calm' };
  const line = habitSentence(h, 'Bedroom');
  // like the schedules: … at / from … to …, in place, for x min (y hr), to why
  expect(line).toMatch(/^Do Meditation after Brushing teeth before Breakfast at \S+.* in Bedroom for 10 min \(0\.17 hr\) to stay calm$/);
  expect(habitSentence({ name: 'Gym', from: '06:00', to: '07:30' })).toMatch(/^Do Gym from .+ to .+ for 90 min \(1\.5 hr\)$/);
  expect(habitSentence({ name: 'Read', why: 'learn' })).toBe('Do Read to learn');
  expect(habitSentence({ name: 'Walk' })).toBe('');
  expect(C.hab.f.find((f) => f.n === 'why')!.opt).toBeFalsy(); // 💭 Why is required, so every habit's sentence ends with it
  const listed = C.hab.sections!.flatMap(([, ns]) => ns);
  for (const n of ['why', 'plc', 'after', 'before']) expect(listed).toContain(n);
});
