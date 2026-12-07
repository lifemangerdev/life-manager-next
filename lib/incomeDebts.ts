import { bizIds, receivedFromName } from './config';

export const tracksIncomeDebt = (receipt: any) => Boolean(receipt?.owe || receipt?.type === 'Debt');

export function incomeDebtDetails(receipt: any, list: (key: string) => any[]) {
  const lender = receivedFromName(list, receipt.con);
  const label = lender ? `Owed to ${lender}` : receipt.type ? `Owed (${String(receipt.type).replace(' › ', ' ')})` : 'Money I owe';
  return {
    name: receipt.date ? `${label} · ${receipt.date}` : label,
    con: String(receipt.con || '').startsWith('ven:') ? '' : receipt.con || '',
    share: receipt.share || 'Personal',
    biz: bizIds(receipt),
  };
}

export function newIncomeDebt(receipt: any, list: (key: string) => any[], ids: Set<string>) {
  let id = Number(receipt.id);
  if (!Number.isSafeInteger(id) || id <= 0) id = Date.now();
  while (ids.has(String(id))) id++;
  ids.add(String(id));
  const amount = Math.max(0, Number(receipt.amt) || 0);
  return {
    id, ...incomeDebtDetails(receipt, list), direction: 'Owed', date: receipt.date || '',
    orig: amount, bal: amount, rate: 0, pay: '', payType: 'One-time', inc: receipt.id,
    created: receipt.created || new Date().toISOString(),
  };
}

/** Link Debt receipts saved before automatic linking was available, once per account. */
export function backfillIncomeDebts(state: any) {
  if (state.moneyInDebtSync) return;
  const list = (key: string): any[] => Array.isArray(state[key]) ? state[key] : [];
  const existing = list('debt');
  const discarded = list('_trash').filter((entry) => entry.section === 'debt').map((entry) => entry.row).filter(Boolean);
  const ids = new Set([...existing, ...discarded].map((debt) => String(debt.id)));
  const linked = new Set([...existing, ...discarded].map((debt) => String(debt.inc ?? '')));
  const added = [];
  for (const receipt of list('inc')) {
    if (receipt.type !== 'Debt' || receipt.id == null || linked.has(String(receipt.id))) continue;
    added.push(newIncomeDebt(receipt, list, ids));
    linked.add(String(receipt.id));
  }
  if (added.length) state.debt = [...existing, ...added];
  state.moneyInDebtSync = true;
}
