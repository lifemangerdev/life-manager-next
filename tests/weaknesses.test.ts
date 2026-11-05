import { expect, it } from 'vitest';
import { C, NAV } from '@/lib/config';
import { isWeakness } from '@/components/pages/lists';

it('a word ticked or tagged as a weakness shows in Lists › Weaknesses', () => {
  expect(C.word.f.some((f) => f.n === 'weak' && f.t === 'checkbox')).toBe(true);
  expect(isWeakness({ weak: 'on' })).toBe(true);
  expect(isWeakness({ tags: ['Weakness'] })).toBe(true);
  expect(isWeakness({ tags: ['economics'] })).toBe(false);
  expect(NAV.find((n: any) => n.k === 'lists')!.subs.some((s: any) => s.k === 'weak')).toBe(true);
});

it('a contact’s designation offers ＋ Create for a new one', () => {
  expect(C.con.f.find((f) => f.n === 'desig')!.create).toBe('designation');
});

it('a contact can be Other: neither personal nor professional', () => {
  expect(C.con.f.find((f) => f.n === 'side')!.o).toEqual(['Personal', 'Professional', 'Both', 'Other']);
});

it('contacts can be filtered by organisation', async () => {
  const { valuesOf } = await import('@/components/Crud');
  const org = C.con.f.find((f) => f.n === 'org')!;
  expect(org.filter).toBe(true);
  expect(valuesOf(org, { org: ['ven:3', 'ven:4@100'] })).toEqual(['ven:3', 'ven:4']);
});

it('the journal shows who you first met that day', async () => {
  const src = (await import('fs')).readFileSync('components/pages/planner.tsx', 'utf8');
  expect(src).toMatch(/list\('con'\)\.filter\(\(c: any\) => c\.met === date\)/);
  expect(src.match(/<FirstMet /g)?.length).toBe(3);
});
