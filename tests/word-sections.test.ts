import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('a word\'s form comes in Main and Other boxes, More photos last, every shown field in one', () => {
  const [main, other] = C.word.sections!;
  expect(main).toEqual(['📝 Main', ['word', 'parent', 'meaning', 'ex', 'photo']]);
  expect(other[0]).toBe('🗂️ Other');
  expect(other[1].slice(0, 6)).toEqual(['subj', 'area', 'prio', 'tags', 'found', 'pos']);
  expect(other[1].at(-1)).toBe('__pics');
  const listed = C.word.sections!.flatMap(([, ns]) => ns);
  for (const f of C.word.f) if (!f.hide) expect(listed).toContain(f.n);
});
