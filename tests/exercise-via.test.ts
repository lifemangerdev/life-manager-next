import { describe, expect, it } from 'vitest';
import { C, VIA } from '@/lib/config';

describe('an exercise asks how it is done', () => {
  it('Via: Equipment or Bodyweight, on the Exercises list and in the plan, after the exercise', () => {
    expect(VIA).toEqual(['Equipment', 'Bodyweight']);
    for (const k of ['exer', 'wp']) expect(C[k].f.find((x) => x.n === 'via')).toMatchObject({ t: 'select', o: VIA, opt: true });
    const wp = C.wp.f.map((x) => x.n);
    expect(wp.indexOf('via')).toBe(wp.indexOf('ex') + 1);
  });
});
