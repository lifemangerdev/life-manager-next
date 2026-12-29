import { bothLim, budPrice, variableLim } from './budprice';
import { budgetBaseUnitPrice } from './baseUnitPrice';
import { bizIds, REPEAT } from './config';

export function linkedBudgetRole(budget: any, roles: any[]) {
  return budget.role ? roles.find((role) => String(role.id) === budget.role && role.isBud && role.bud === String(budget.id)) : undefined;
}

export function roleBudgetFields(role: any, budget: any, businesses: any[]) {
  const fields = {
    name: role.name,
    min: Number(role.salMin) || 0,
    cur: Number(role.salCurrent) || 0,
    ideal: Number(role.salMax) || 0,
    use: role.rec || 'Daily',
    useDays: role.rec === 'Weekly' ? role.days || [] : [],
  };
  const next = { ...budget, ...fields };
  const customers = bizIds(budget).reduce((sum, id) => sum + (Number(businesses.find((b) => String(b.id) === id)?.customers) || 0), 0);
  const total = variableLim(next, customers) ?? bothLim(next) ?? (Number(budget.qty) || 1) * budPrice(next);
  return {
    ...fields,
    lim: Math.round(total * 100) / 100,
    buyPrice: budget.kind === 'Service' ? 0 : Math.round((Number(budget.buyQty) || 0) * fields.cur * 100) / 100,
    basePrice: budget.kind === 'Service' ? 0 : (budgetBaseUnitPrice(next) ?? 0),
  };
}

export function budgetRoleFields(budget: any) {
  const repeat = budget.use || budget.rec;
  return {
    name: budget.name,
    salMin: Number(budget.min) || '',
    salCurrent: Number(budget.cur) || '',
    salMax: Number(budget.ideal) || '',
    ...(REPEAT.includes(repeat) ? {
      rec: repeat,
      days: repeat === 'Weekly' ? (budget.use ? budget.useDays : budget.days) || [] : [],
    } : {}),
  };
}
