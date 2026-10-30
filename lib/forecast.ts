/* A subscription business, month by month: customers join and leave, revenue follows them, costs come from the budget. */
export type ForecastInput = { start: number; joins: number; churn: number; price: number; fixed: number; perCustomer: number; months: number };
export type ForecastMonth = { month: number; customers: number; revenue: number; cost: number; profit: number };

export function forecast(i: ForecastInput): ForecastMonth[] {
  const out: ForecastMonth[] = [];
  let c = Math.max(0, i.start);
  const keep = 1 - Math.min(100, Math.max(0, i.churn)) / 100;
  for (let m = 1; m <= Math.max(1, Math.min(60, i.months)); m++) {
    c = c * keep + Math.max(0, i.joins);
    const revenue = c * i.price, cost = i.fixed + c * i.perCustomer;
    out.push({ month: m, customers: c, revenue, cost, profit: revenue - cost });
  }
  return out;
}
/** The first month that makes a profit of at least `target`; 0 when none in the forecast does. */
export const firstMonthAt = (rows: ForecastMonth[], target = 0) => rows.find((r) => r.profit >= target)?.month ?? 0;
/** Customers needed each month to cover costs, or to reach a profit target; 0 when each customer doesn't add profit. */
export const customersFor = (i: Pick<ForecastInput, 'price' | 'fixed' | 'perCustomer'>, target = 0) => (i.price > i.perCustomer ? Math.ceil((i.fixed + target) / (i.price - i.perCustomer)) : 0);
