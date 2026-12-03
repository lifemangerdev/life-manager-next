export type BudgetPayType = 'Cash' | 'Free' | 'EMI';

export function emiCount(value: unknown): number {
  const count = Number(value);
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}

export function budgetPayType(budget: { payType?: string; emiTotal?: unknown } | null | undefined): BudgetPayType {
  if (budget?.payType === 'Free') return 'Free';
  if (budget?.payType === 'EMI' || (!budget?.payType && emiCount(budget?.emiTotal) > 0)) return 'EMI';
  return 'Cash';
}

export function budgetEmiAmount(budget: { payType?: string; emiTotal?: unknown; emiAmount?: unknown; lim?: unknown } | null | undefined): number {
  if (budgetPayType(budget) !== 'EMI') return 0;
  const amount = Number(budget?.emiAmount);
  if (amount > 0) return amount;
  const total = emiCount(budget?.emiTotal);
  const limit = Number(budget?.lim);
  return total && limit > 0 ? Math.round((limit / total) * 100) / 100 : 0;
}

export function budgetEmiTotalAmount(budget: { payType?: string; emiTotal?: unknown; emiAmount?: unknown } | null | undefined): number {
  if (budgetPayType(budget) !== 'EMI') return 0;
  const total = emiCount(budget?.emiTotal);
  const amount = Number(budget?.emiAmount);
  return total && amount > 0 ? Math.round(total * amount * 100) / 100 : 0;
}

export function budgetEmi(
  budget: { id: number | string; payType?: string; emiTotal?: number },
  expenses: { bud?: number | string; emiPaid?: number }[],
) {
  if (budgetPayType(budget) !== 'EMI') return null;
  const total = emiCount(budget.emiTotal);
  if (!total) return null;
  const paid = expenses.reduce((count, expense) => (
    String(expense.bud) === String(budget.id) ? count + emiCount(expense.emiPaid) : count
  ), 0);
  return { total, paid, left: Math.max(0, total - paid) };
}
