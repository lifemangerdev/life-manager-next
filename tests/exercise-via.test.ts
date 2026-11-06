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

describe('the Exercises filter', () => {
  it('tells exercises in the workout plan from the rest', async () => {
    const { applyFilters } = await import('@/components/Crud');
    const rows = [{ id: 1, name: 'Push-up' }, { id: 2, name: 'Plank' }];
    const list = (k: string) => (k === 'wp' ? [{ ex: 'push-up ' }] : []);
    const ids = (v: string) => applyFilters(C.exer.f, rows, { inPlan: v }, list, false).map((r: any) => r.id);
    expect(ids('Yes')).toEqual([1]);
    expect(ids('No')).toEqual([2]);
  });
});
