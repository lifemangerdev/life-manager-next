import { describe, expect, it } from 'vitest';
import { fromBudget, fromPlace } from '@/lib/placeitems';
import { C } from '@/lib/config';

describe('📦 what is kept at a place', () => {
  const buds = [{ id: 1, name: 'Study table' }, { id: 2, name: 'Chair', plc: 9 }, { id: 3, name: 'Lamp', plc: 7 }];
  it('places ask What’s here, from the budget', () => expect(C.plc.f.find((x) => x.n === 'items')?.links?.[0][0]).toBe('bud'));
  it('items picked at a place take it; ones taken out lose it', () => {
    expect(fromPlace({ id: 7, items: ['bud:3'] }, { id: 7, items: ['bud:1', 'bud:2'] }, buds)).toEqual([[1, '7'], [2, '7'], [3, '']]);
  });
  it('a budget item’s place puts it in that place, and out of the one before', () => {
    const places = [{ id: 7, items: ['bud:2'] }, { id: 9, items: [] }];
    expect(fromBudget({ id: 2, plc: 7 }, { id: 2, plc: 9 }, places)).toEqual([[7, []], [9, ['bud:2']]]);
    expect(fromBudget({ id: 2, plc: 7 }, null, places)).toEqual([[7, []]]);
  });
});
