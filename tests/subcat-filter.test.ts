import { describe, expect, it } from 'vitest';
import { applyFilters } from '@/components/Crud';

describe('the sub-category filter', () => {
  const fields: any[] = [{ n: 'name', l: 'Name' }, { n: 'cat', l: 'Category', t: 'select', split: 'Sub-category' }];
  const rows = [{ id: 1, cat: 'Diet › Grocery' }, { id: 2, cat: 'Diet › Snacks' }, { id: 3, cat: 'Home' }];
  const ids = (flt: any) => applyFilters(fields, rows, flt, () => [], false).map((r: any) => r.id);
  it('narrows a main category to one of its subs', () => {
    expect(ids({ cat: 'Diet' })).toEqual([1, 2]);
    expect(ids({ cat: 'Diet', cat__sub: 'Diet › Snacks' })).toEqual([2]);
    expect(ids({ cat__sub: 'Diet › Grocery' })).toEqual([1]);
  });
  it('can leave a sub-category out', () => expect(ids({ cat: 'Diet', cat__sub: 'Diet › Snacks', __not_cat__sub: '1' })).toEqual([1]));
});
