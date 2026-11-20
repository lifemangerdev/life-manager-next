import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { idsIn } from '@/lib/idLinks';

it('🧱 a habit links its problems (searched, or added new); the problem form no longer asks for habits', () => {
  const f = C.hab.f.find((x) => x.n === 'prob')!;
  expect(f).toMatchObject({ t: 'ref', ref: 'prob', many: true, opt: true, search: true, addNew: 'problem' });
  expect(C.hab.sections![0][1]).toContain('prob');
  expect(C.prob.f.some((x) => x.n === 'hab')).toBe(false);
  expect(idsIn(['7', 8])).toEqual(['7', '8']);
  expect(idsIn('7, 8')).toEqual(['7', '8']);
  expect(idsIn(undefined)).toEqual([]);
});
