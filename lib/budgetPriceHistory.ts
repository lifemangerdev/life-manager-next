export type BudgetPricePoint = { date: string; value: number | null };

const priceValue = (value: unknown) => {
  const parsed = Number(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

export function withInitialBudgetPriceHistory(row: any, date: string) {
  if (Array.isArray(row.priceHistory)) return row;
  const value = priceValue(row.cur);
  return value > 0 ? { ...row, priceHistory: [{ date, value }] } : row;
}

export function withBudgetPriceHistory(before: any, after: any, date: string) {
  const previous = priceValue(before.cur);
  const value = priceValue(after.cur);
  if (previous === value) return after;

  const history: BudgetPricePoint[] = Array.isArray(before.priceHistory) ? before.priceHistory : [];
  return {
    ...after,
    priceHistory: [...history, { date, value: value > 0 ? value : null }],
  };
}
