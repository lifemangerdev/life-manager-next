import { nameKey } from './categories';

export const GST_RATES = ['0', '0.25', '1', '1.5', '3', '5', '6', '7.5', '12', '18', '28', '40'];

export function productCategoryGstRates(names: string[], categories: { name: string; gstRate?: string | number }[]): number[] {
  const selected = new Set(names.map(nameKey));
  const rates = categories
    .filter((category) => selected.has(nameKey(category.name)))
    .map((category) => String(category.gstRate ?? '').trim())
    .filter((rate) => GST_RATES.includes(rate));
  return [...new Set(rates.map(Number))];
}

type ExpenseGstFields = { gstRate?: unknown; cat?: unknown; desc?: unknown; merch?: unknown; brand?: unknown };

export function expenseGstRate(expense: ExpenseGstFields, infer = true): number | null {
  const saved = String(expense.gstRate ?? '').trim();
  if (saved) return GST_RATES.includes(saved) ? Number(saved) : null;
  if (!infer) return null;

  const category = String(expense.cat ?? '').split(' › ').at(-1)?.trim().toLowerCase();
  const description = String(expense.desc ?? '');
  const provider = [expense.merch, expense.brand].some((name) => /\b(airtel|jio|vodafone|bsnl|mtnl|vi prepaid)\b/i.test(String(name ?? '')));
  if (['mobile recharge', 'phone recharge', 'wifi', 'wi-fi', 'broadband', 'telecom'].includes(category || '')
    || /\b(?:mobile|phone|sim|airtel|jio|vodafone|vi|bsnl|mtnl)\s+(?:prepaid\s+|postpaid\s+)?(?:recharge|bill|plan)\b/i.test(description)
    || /\b(?:broadband|wi-?fi|internet)\s+(?:recharge|bill|plan|subscription)\b/i.test(description)
    || (provider && /\b(?:recharge|prepaid|postpaid)\b/i.test(description))) return 18;
  return null;
}

export function gstAmounts(amount: number, rate: number, inclusive: boolean) {
  const paise = Math.round(amount * 100);
  const tax = Math.round(paise * rate / (inclusive ? 100 + rate : 100));
  return {
    tax: tax / 100,
    net: (inclusive ? paise - tax : paise) / 100,
    gross: (inclusive ? paise : paise + tax) / 100,
  };
}
