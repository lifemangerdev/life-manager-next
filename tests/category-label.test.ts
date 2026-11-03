import { expect, it } from 'vitest';
import { catLabel } from '@/lib/categories';

it('shows sub-category before its parent category and icon', () => {
  const cats = [{ id: 1, name: 'Food & Ingredients (COGS)', icon: '🍳', subs: ['Pulses & Legumes'] }];
  expect(catLabel(cats, 'Food & Ingredients (COGS) › Pulses & Legumes'))
    .toBe('Pulses & Legumes (🍳 Food & Ingredients (COGS))');
});

it('keeps the icon before a main category', () => {
  const cats = [{ id: 1, name: 'Food & Ingredients (COGS)', icon: '🍳', subs: [] }];
  expect(catLabel(cats, 'Food & Ingredients (COGS)')).toBe('🍳 Food & Ingredients (COGS)');
});
