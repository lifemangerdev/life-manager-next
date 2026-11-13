/*
 * 🔁 Moving your own money: from one bank account to another, or to and from 💵 Cash in hand (Money Out › Transfer).
 * Not money spent or earned, so not in any total: it only takes from one place and adds to the other. Bank balances
 * move as transfers are added, changed or deleted (like money in and expenses, lib/bankflow); cash in hand, which is
 * worked out from what was paid and received in cash, counts them too.
 */
type Row = any;
/** The value a transfer's From / To stores for cash in hand (anything else is a bank account's id). */
export const CASH = 'cash';

/** How a transfer moves each bank account: − from, + to (cash in hand isn't an account; nothing when both are the same). */
function moves(r: Row | null): [string, number][] {
  const amt = +r?.amt || 0, from = String(r?.from || ''), to = String(r?.to || '');
  if (!r || !amt || from === to) return [];
  return [...(from && from !== CASH ? [[from, -amt] as [string, number]] : []), ...(to && to !== CASH ? [[to, amt] as [string, number]] : [])];
}
/** The change to each account when a transfer goes from `before` to `after` (either can be null: added, or deleted). */
export function transferDeltas(before: Row | null, after: Row | null): Map<string, number> {
  const out = new Map<string, number>();
  moves(before).forEach(([id, v]) => out.set(id, (out.get(id) || 0) - v));
  moves(after).forEach(([id, v]) => out.set(id, (out.get(id) || 0) + v));
  [...out].forEach(([id, v]) => { if (!Math.round(v * 100)) out.delete(id); });
  return out;
}
/** What transfers did to cash in hand: + taken out of a bank as cash, − cash put into a bank. */
export function transferCash(rows: Row[]): number {
  return rows.reduce((a, r) => {
    const amt = +r.amt || 0, from = String(r.from || ''), to = String(r.to || '');
    if (!amt || from === to) return a;
    return a + (to === CASH ? amt : 0) - (from === CASH ? amt : 0);
  }, 0);
}
