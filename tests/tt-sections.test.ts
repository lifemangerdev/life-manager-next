import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('a time entry\'s form comes in Main, Time and Other boxes, every field in one', () => {
  expect(C.tt.sections).toEqual([
    ['📝 Main', ['task', 'cat', 'tags', 'work', 'wcat', 'todoId']],
    ['⏱️ Time', ['date', 'start', 'end', 'mins']],
    ['🗂️ Other', ['plc', 'room', 'with', 'notes']],
  ]);
  const listed = C.tt.sections!.flatMap(([, ns]) => ns);
  for (const f of C.tt.f) expect(listed).toContain(f.n);
});
