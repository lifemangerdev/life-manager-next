import { expect, it } from 'vitest';
import { meContact } from '@/lib/mecontact';
import { workSnapshot } from '@/lib/workshare';

it('makes a Me contact from the profile, and keeps it in step', () => {
  const me = { name: 'Dev Garg', phone: '9876543210', cc: '+91', email: 'dev@example.com', dob: '1998-05-04', gender: 'Male' };
  const first = meContact(me, [{ id: 1, name: 'Asha' }])!;
  expect(first.add).toMatchObject({ name: 'Me', self: true, nick: 'Dev Garg', phone: '9876543210', email: 'dev@example.com', bday: '1998-05-04' });
  const row = { id: 9, ...first.add };
  expect(meContact(me, [row])).toBeNull();
  // the profile changes: so does the contact, and nothing else of it
  expect(meContact({ ...me, email: 'new@example.com' }, [{ ...row, notes: 'hi' }])).toEqual({ patch: [{ ...row, notes: 'hi' }, { email: 'new@example.com' }] });
  // renamed by hand: back to Me
  expect(meContact(me, [{ ...row, name: 'Someone' }])!.patch![1]).toEqual({ name: 'Me' });
});

it('the Me contact is never shared through work access', () => {
  const snap = workSnapshot({ prof: {}, con: [{ id: 1, name: 'Me', self: true, side: 'Both', phone: 'SECRET' }, { id: 2, name: 'Client', share: 'Work' }] });
  expect(JSON.stringify(snap)).not.toContain('SECRET');
  expect(JSON.stringify(snap)).toContain('Client');
});
