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

describe('a plan exercise asks its type', () => {
  it('Physical exercise, Yoga or Other, before the exercise; Via only for physical ones', async () => {
    const { EX_TYPES } = await import('@/lib/config');
    expect(EX_TYPES).toEqual(['Physical exercise', 'Yoga', 'Other']);
    const names = C.wp.f.map((x) => x.n);
    expect(names.indexOf('etype')).toBe(names.indexOf('ex') - 1);
    expect(C.wp.f.find((x) => x.n === 'via')!.hideWhen).toEqual(['etype', ['Yoga', 'Other']]);
  });
});

describe('equipment from the budget', () => {
  it('Equipment asks which, from your budget items, on the plan and on Physical exercises', () => {
    for (const k of ['exer', 'wp']) {
      const f = C[k].f.find((x) => x.n === 'equip')!;
      expect(f).toMatchObject({ t: 'links', opt: true, showWhen: ['via', ['Equipment']] });
      expect(f.links?.[0][0]).toBe('bud');
      const names = C[k].f.map((x) => x.n);
      expect(names.indexOf('equip')).toBe(names.indexOf('via') + 1);
    }
  });
});
