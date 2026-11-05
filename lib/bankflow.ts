/*
 * 🏦 Bank balances follow your money: money in linked to an account adds to its balance, an expense linked to one takes
 * from it. Only changes from here on move it (adding, editing, deleting), so what's already in a balance isn't counted twice.
 */
type Row = any;
/** How much a row moves its account: + for money in, − for an expense; nothing in cash, or if someone else paid. */
export function bankMove(k: 'inc' | 'exp', r: Row): [string, number] | null {
  if (!r || !r.bank || r.pay === 'Cash' || (k === 'exp' && r.payer === 'Someone else paid')) return null;
  // a sale refunded to the customer only keeps what's left
  const amt = (+r.amt || 0) - (k === 'inc' ? +r.refunded || 0 : 0);
  return amt ? [String(r.bank), k === 'inc' ? amt : -amt] : null;
}
/** The change to each account when a row goes from `before` to `after` (either can be null: added, or deleted). */
export function bankDeltas(k: 'inc' | 'exp', before: Row | null, after: Row | null): Map<string, number> {
  const out = new Map<string, number>();
  const take = (m: [string, number] | null, sign: number) => { if (m) out.set(m[0], (out.get(m[0]) || 0) + sign * m[1]); };
  take(bankMove(k, before), -1);
  take(bankMove(k, after), 1);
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
