import { describe, expect, it } from 'vitest';
import { seasonGaps, seasonOf } from '@/lib/seasons';

describe('seasons', () => {
  it("cover India's whole year, one season a month", () => {
    expect(seasonGaps(undefined)).toEqual({ missing: [], twice: [] });
    expect([1, 3, 5, 8, 10, 12].map((m) => seasonOf(m))).toEqual(['Winter', 'Spring', 'Summer', 'Monsoon', 'Autumn', 'Winter']);
  });
  it('follow a changed timeline, and say what it leaves out', () => {
    const saved = { Summer: { from: 3, to: 6 } };
    expect(seasonOf(3, { Summer: { from: 3, to: 6 }, Spring: { from: 2, to: 2 } })).toBe('Summer');
    expect(seasonGaps(saved).twice).toEqual([3]);
    expect(seasonGaps({ Monsoon: { from: 7, to: 8 } }).missing).toEqual([9]);
  });
});
