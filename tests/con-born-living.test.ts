import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('📍 a contact’s location comes in two boxes: 🍼 Born in and 🏠 Living in', () => {
  const f = C.con.f.map((x: any) => x.n), at = (n: string) => f.indexOf(n);
  const sec = (n: string) => (C.con.f.find((x: any) => x.n === n) as any).sec;
  expect(sec('bplace')).toBe('🍼 Born in'); expect(sec('addr')).toBe('🏠 Living in');
  expect(f.slice(at('bplace'), at('bplace') + 4)).toEqual(['bplace', 'bcountry', 'bstate', 'bcity']);
  expect(f.slice(at('addr'), at('addr') + 4)).toEqual(['addr', 'lcountry', 'lstate', 'lcity']);
});
