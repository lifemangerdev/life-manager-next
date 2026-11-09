import { expect, it } from 'vitest';
import { C, EXER_NOTES } from '@/lib/config';

it('a physical exercise form: Main (name, muscle, photo, via) and Info (sets, reps, rest, details from the template)', () => {
  const s = C.exer.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', 'ℹ️ Info']);
  expect(s[0][1].slice(0, 4)).toEqual(['name', 'mus', 'photo', 'via']);
  expect(s[0][1]).toContain('level');
  expect(C.exer.f.find((f) => f.n === 'level')!.o).toEqual(['Beginner', 'Intermediate', 'Advanced']);
  expect(s[1][1]).toEqual(['sets', 'reps', 'rest', 'notes']);
  expect(C.exer.f.find((f) => f.n === 'notes')!.l).toBe('Details');
  expect(EXER_NOTES).toContain('How to do it');
  const listed = new Set(s.flatMap(([, ns]) => ns));
  expect(C.exer.f.filter((f) => !listed.has(f.n) && !f.hide && !f.derive).map((f) => f.n)).toEqual([]);
});
