/*
 * 🏦 Bank balances follow your money: money in linked to an account adds to its balance, an expense linked to one takes
 * from it. Only changes from here on move it (adding, editing, deleting), so what's already in a balance isn't counted twice.
 */
type Row = any;
export const OTHER_EXPENSE_BANK = 'other';
/**
 * Gross simple-interest estimates at the current balance and an unchanged annual rate.
 * A missing rate or balance means there is no estimate.
 */
export function bankInterestEstimate(balance: unknown, annualRate: unknown) {
  const amount = (value: unknown) =>
    typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
  const principal = amount(balance), rate = amount(annualRate);
  if (!Number.isFinite(principal) || !Number.isFinite(rate) || rate < 0) return null;
  const yearly = Math.max(0, principal) * (rate / 100);
  return Number.isFinite(yearly) ? { rate, yearly, monthly: yearly / 12 } : null;
}

/** How much a row moves its account: + for money in, − for an expense or a refund given; nothing in cash, or if someone else paid. */
export function bankMove(k: 'inc' | 'exp' | 'rfd', r: Row): [string, number] | null {
  if (!r || !r.bank || r.pay === 'Cash' || (k === 'exp' && (r.bank === OTHER_EXPENSE_BANK || r.payer === 'Someone else paid'))) return null;
  const amt = +r.amt || 0;
  return amt ? [String(r.bank), k === 'inc' ? amt : -amt] : null;
}
/**
 * 👤 The other side: an account linked to a contact (Banks › Account holder) gets what an expense paid them, and gives what
 * money in received from them; not in cash, nor an expense someone else paid. `holderBank` finds a row's contact's account.
 */
export function holderMove(k: 'inc' | 'exp' | 'rfd', r: Row, holderBank?: (r: Row) => string | null): [string, number] | null {
  if (!r || !holderBank || k === 'rfd' || r.pay === 'Cash' || (k === 'exp' && r.payer === 'Someone else paid')) return null;
  const to = holderBank(r), amt = +r.amt || 0;
  // a payment between an account and itself moves nothing
  if (!to || !amt || (r.bank && String(r.bank) === to)) return null;
  return [to, k === 'exp' ? amt : -amt];
}
/** The change to each account when a row goes from `before` to `after` (either can be null: added, or deleted). */
export function bankDeltas(k: 'inc' | 'exp' | 'rfd', before: Row | null, after: Row | null, holderBank?: (r: Row) => string | null): Map<string, number> {
  const out = new Map<string, number>();
  const take = (m: [string, number] | null, sign: number) => { if (m) out.set(m[0], (out.get(m[0]) || 0) + sign * m[1]); };
  take(bankMove(k, before), -1);
  take(bankMove(k, after), 1);
  take(holderMove(k, before, holderBank), -1);
  take(holderMove(k, after, holderBank), 1);
  [...out].forEach(([id, v]) => { if (!Math.round(v * 100)) out.delete(id); });
  return out;
}
/** Applies them to the accounts. */
export function applyBankDeltas(deltas: Map<string, number>, banks: Row[], patch: (k: string, id: any, ch: any) => void) {
  deltas.forEach((v, id) => {
    const b = banks.find((x) => String(x.id) === id);
    if (b) patch('bank', b.id, { bal: Math.round(((+b.bal || 0) + v) * 100) / 100, edited: new Date().toISOString() });
  });
}
