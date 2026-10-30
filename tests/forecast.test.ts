import { describe, expect, it } from 'vitest';
import { customersFor, firstMonthAt, forecast } from '@/lib/forecast';

const base = { start: 100, joins: 20, churn: 10, price: 1000, fixed: 50000, perCustomer: 400, months: 3 };

describe('sales forecast', () => {
  it('adds joiners and removes leavers each month', () => {
    const r = forecast(base);
    expect(r[0].customers).toBe(110);
    expect(r[1].customers).toBe(119);
    expect(r[2].customers).toBeCloseTo(127.1);
    expect(r[0]).toMatchObject({ month: 1, revenue: 110000, cost: 94000, profit: 16000 });
  });
  it('finds break-even and customers needed', () => {
    expect(firstMonthAt(forecast({ ...base, start: 0, joins: 40, churn: 0, months: 6 }))).toBe(3);
    expect(firstMonthAt(forecast({ ...base, start: 0, joins: 0 }))).toBe(0);
    expect(customersFor(base)).toBe(84);
    expect(customersFor(base, 60000)).toBe(184);
    expect(customersFor({ price: 100, fixed: 10, perCustomer: 100 })).toBe(0);
  });
  it('stays sensible with odd inputs', () => {
    expect(forecast({ ...base, churn: 500, joins: 0 })[0].customers).toBe(0);
    expect(forecast({ ...base, months: 0 })).toHaveLength(1);
    expect(forecast({ ...base, months: 900 })).toHaveLength(60);
  });
});
