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

describe('a sub-activity linked to music, books, words…', () => {
  it('can be linked to learning resources and words as well as the budget, with their name and photo', async () => {
    const { linkables, fromBudget } = await import('@/components/Crud');
    const data: Record<string, any[]> = { bud: [{ id: 1, name: 'Toothbrush' }], mus: [{ id: 5, title: 'Morning raga', photo: 'cover1' }], bk: [{ id: 6, title: 'Atomic Habits' }], word: [{ id: 7, word: 'Serendipity' }], con: [{ id: 8, name: 'Ravi', photo: 'ravi.jpg' }], nm: [{ id: 9, name: 'Sadhguru' }] };
    const all = linkables((k) => data[k] || []);
    expect(all.map((x) => x.id)).toEqual(expect.arrayContaining(['1', 'mus:5', 'bk:6', 'word:7', 'con:8', 'nm:9']));
    expect(fromBudget({ t: '', b: 'con:8' }, all)).toMatchObject({ t: 'Ravi', p: 'ravi.jpg' });
    expect(fromBudget({ t: '', b: 'mus:5' }, all)).toMatchObject({ t: 'Morning raga', p: 'cover1' });
    expect(fromBudget({ t: '', b: ['1', 'bk:6'] }, all).t).toBe('Toothbrush + Atomic Habits');
  });
});

describe('a sub-activity linked to a dish or the meal plan', () => {
  it('a dish gives its name and photo; a meal of the plan gives today’s food and its dish’s photo', async () => {
    const { linkables, fromBudget } = await import('@/components/Crud');
    const { DAYS } = await import('@/lib/util');
    const day = DAYS[(new Date().getDay() + 6) % 7];
    const data: Record<string, any> = { dish: [{ id: 3, name: 'Poha', photo: 'poha.jpg' }], mealPlan: { [day]: { breakfast: 'Poha\nTea' } } };
    const all = linkables((k) => data[k] || []);
    expect(fromBudget({ t: '', b: 'dish:3' }, all)).toMatchObject({ t: 'Poha', p: 'poha.jpg' });
    expect(fromBudget({ t: '', b: 'mplan:breakfast' }, all)).toMatchObject({ t: 'Poha, Tea', p: 'poha.jpg' });
    expect(fromBudget({ t: '', b: 'mplan:dinner' }, all).t).toBe('Dinner (meal plan)');
  });
});

describe('photos of linked dishes and meals', () => {
  it('a meal of the plan finds its dish anywhere in it; several links show the first photo', async () => {
    const { linkables, fromBudget } = await import('@/components/Crud');
    const { DAYS } = await import('@/lib/util');
    const day = DAYS[(new Date().getDay() + 6) % 7];
    const data: Record<string, any> = { dish: [{ id: 1, name: 'Tea' }, { id: 3, name: 'Poha', photo: 'poha.jpg' }], mealPlan: { [day]: { breakfast: 'Tea\nPoha (1 plate)' } }, bud: [{ id: 9, name: 'Plate' }] };
    const all = linkables((k) => data[k] || []);
    expect(fromBudget({ t: '', b: 'mplan:breakfast' }, all).p).toBe('poha.jpg');
    expect(fromBudget({ t: '', b: ['9', 'dish:3'] }, all).p).toBe('poha.jpg');
    expect(fromBudget({ t: '', b: ['9', 'dish:3'], p: 'mine.jpg' }, all).p).toBe('mine.jpg');
  });
});
