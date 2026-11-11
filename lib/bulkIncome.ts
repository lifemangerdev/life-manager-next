import { bankDeltas } from './bankflow';

export const INCOME_CLEAR = '-';
/** Fields left on Don't change are absent from the patch. */
export function incomeBulkChanges(values: Record<string, string>, row: any = {}) {
  const out: Record<string, any> = {};
  for (const key of ['share', 'date', 'type', 'pay', 'bank', 'con']) {
    const value = String(values[key] || '').trim();
    if (value) out[key] = value === INCOME_CLEAR && ['bank', 'con'].includes(key) ? '' : value;
  }
  if (out.share === 'Personal') out.biz = [];
  if (out.pay === 'Cash' || (out.bank !== undefined && (out.pay || row.pay) === 'Cash')) out.bank = '';
  return out;
}

/** Aggregate first so several receipts moving the same account don't overwrite each other's changes. */
export function incomeBulkBankDeltas(pairs: [any, any][], holderBank: (row: any) => string | null) {
  const total = new Map<string, number>();
  pairs.forEach(([before, after]) => bankDeltas('inc', before, after, holderBank).forEach((value, id) => total.set(id, (total.get(id) || 0) + value)));
  return total;
}
