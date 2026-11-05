import { describe, expect, it } from 'vitest';
import { budIdsOf, fromBudget } from '@/components/Crud';

describe('a sub-activity linked to budget items', () => {
  const buds = [{ id: 1, name: 'Toothbrush', photo: 'p1' }, { id: 2, name: 'Toothpaste' }];
  it('reads one id (older items) or several', () => {
    expect(budIdsOf({ t: 'x', b: '1' })).toEqual(['1']);
    expect(budIdsOf({ t: 'x', b: ['1', '2'] })).toEqual(['1', '2']);
    expect(budIdsOf({ t: 'x' })).toEqual([]);
  });
  it('is the budget item when linked to one, named after them until you name it yourself', () => {
    expect(fromBudget({ t: 'old', b: '1' }, buds)).toMatchObject({ t: 'Toothbrush', p: 'p1' });
    expect(fromBudget({ t: '', b: ['1', '2'] }, buds).t).toBe('Toothbrush + Toothpaste');
    expect(fromBudget({ t: 'Brush teeth', own: 1, b: ['1', '2'] }, buds).t).toBe('Brush teeth');
    expect(fromBudget({ t: 'Morning brush', own: 1, b: '1' }, buds)).toMatchObject({ t: 'Morning brush', p: 'p1' });
  });
});
