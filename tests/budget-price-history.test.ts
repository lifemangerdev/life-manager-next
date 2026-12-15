import { describe, expect, it } from 'vitest';
import { withBudgetPriceHistory, withInitialBudgetPriceHistory } from '@/lib/budgetPriceHistory';

describe('Budget current price history', () => {
  it('records an initial price and each actual update, including when a price is cleared', () => {
    const created = withInitialBudgetPriceHistory({ id: 1, cur: '800' }, '2026-12-01T10:00:00.000Z');
    expect(created.priceHistory).toEqual([{ date: '2026-12-01T10:00:00.000Z', value: 800 }]);

    const changed = withBudgetPriceHistory(created, { ...created, cur: 950 }, '2026-12-04T10:00:00.000Z');
    expect(changed.priceHistory).toEqual([
      { date: '2026-12-01T10:00:00.000Z', value: 800 },
      { date: '2026-12-04T10:00:00.000Z', value: 950 },
    ]);

    const unchanged = withBudgetPriceHistory(changed, { ...changed, cur: '950' }, '2026-12-04T10:01:00.000Z');
    expect(unchanged.priceHistory).toHaveLength(2);

    const cleared = withBudgetPriceHistory(changed, { ...changed, cur: 0 }, '2026-12-05T10:00:00.000Z');
    expect(cleared.priceHistory.at(-1)).toEqual({ date: '2026-12-05T10:00:00.000Z', value: null });
  });

  it('does not invent a starting point for an item without a current price', () => {
    const item = { id: 2, cur: '' };
    expect(withInitialBudgetPriceHistory(item, '2026-12-01T10:00:00.000Z')).toBe(item);
  });
});
