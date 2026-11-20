import { expect, test } from 'vitest';
import { C } from '@/lib/config';

test('the habit form comes in Main, More info, Time and Other boxes, every field in one', () => {
  const s = C.hab.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', 'ℹ️ More info', '⏱️ Time', '🗂️ Other']);
  expect(s[0][1].slice(0, 7)).toEqual(['name', 'isBud', 'cost', 'isProb', 'ideal', 'share', 'biz']);
  expect(s[1][1].slice(0, 3)).toEqual(['photo', 'deleg', 'cat']);
  expect(s[2][1]).toContain('rec'); expect(s[2][1]).toContain('todSet'); expect(s[2][1]).toContain('minDur');
  // 🔗 after / before another habit or a schedule activity
  expect(s[2][1].slice(-2)).toEqual(['after', 'before']);
  expect(C.hab.f.find((f) => f.n === 'after')!.from!.map((x) => x[0])).toEqual(['hab', 'schi', 'sch']);
  expect(s[3][1][0]).toBe('__pics');
  const listed = s.flatMap(([, ns]) => ns);
  for (const f of C.hab.f) expect(listed).toContain(f.n);
});
