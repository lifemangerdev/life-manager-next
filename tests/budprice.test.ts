import { describe, expect, it } from 'vitest';
import { budPrice } from '@/lib/budprice';

describe('a budget item’s price', () => {
  it('is its current price when set', () => expect(budPrice({ cur: '120', min: '50', ideal: '200' })).toBe(120));
  it('is halfway between minimum and ideal without one', () => expect(budPrice({ min: '50', ideal: '200' })).toBe(125));
  it('is whichever of them is set, else 0', () => {
    expect(budPrice({ ideal: '200' })).toBe(200);
    expect(budPrice({ min: '50' })).toBe(50);
    expect(budPrice({})).toBe(0);
  });
});
