/*
 * 👤 Me: you, as one of your contacts, so you can be picked anywhere a contact can (Paid to, Received from, delegated to…).
 * Its details come from your Profile and follow it; the rest of the contact (relations, notes…) is yours to fill.
 */
const FROM_PROFILE: [string, string][] = [['nick', 'name'], ['phone', 'phone'], ['cc', 'cc'], ['email', 'email'], ['gender', 'gender'], ['bday', 'dob'], ['bcountry', 'bcountry'], ['bstate', 'bstate'], ['bcity', 'bcity']];
export const isMe = (c: any) => !!c?.self;

/** What the Me contact should hold now: the new row to add, or the changes to make (null: it's already right). */
export function meContact(me: any, cons: any[]): { add?: any; patch?: [any, any] } | null {
  const want: any = { name: 'Me', self: true, side: 'Both', ...Object.fromEntries(FROM_PROFILE.map(([c, p]) => [c, me?.[p] ?? ''])) };
  const mine = cons.find(isMe);
  if (!mine) return { add: want };
  const ch = Object.fromEntries(Object.entries(want).filter(([k, v]) => String(mine[k] ?? '') !== String(v ?? '')));
  return Object.keys(ch).length ? { patch: [mine, ch] } : null;
}
