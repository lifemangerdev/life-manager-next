import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🧩 every schedule’s activity name is picked from the Activity list, or a new one is created', () => {
  const lists: Record<string, any[]> = { schi: [{ id: 1, title: 'Gym', sub: [{ t: 'Warm up' }] }], hab: [{ id: 2, name: 'Meditate' }] };
  for (const k of ['sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht']) {
    const t = C[k].f.find((f) => f.n === 'title')!;
    expect(t.t).toBe('combo');
    expect(t.create).toBe('activity');
    expect(t.opts!((x) => lists[x] || [])).toEqual(['Gym', 'Meditate', 'Warm up']);
  }
});

it('🧩 an activity added to any ideal schedule is offered in every other one (e.g. self-dependent → night owl self-dependent)', () => {
  const lists: Record<string, any[]> = { schs: [{ id: 7, title: 'Pre-workout meal', from: '05:30', to: '05:45' }], scho: [{ id: 8, title: 'Late walk' }] };
  const t = C.schos.f.find((f) => f.n === 'title')!;
  expect(t.opts!((x) => lists[x] || [])).toEqual(['Late walk', 'Pre-workout meal']);
});
