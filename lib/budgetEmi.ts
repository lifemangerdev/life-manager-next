export function emiCount(value: unknown): number {
  const count = Number(value);
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}

export function budgetEmi(budget: { id: number | string; emiTotal?: number }, expenses: { bud?: number | string; emiPaid?: number }[]) {
  const total = emiCount(budget.emiTotal);
  if (!total) return null;
  const paid = expenses.reduce((count, expense) => (
    String(expense.bud) === String(budget.id) ? count + emiCount(expense.emiPaid) : count
  ), 0);
  return { total, left: Math.max(0, total - paid) };
}
