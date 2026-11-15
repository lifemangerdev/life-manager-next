import { expect, it } from 'vitest';
import { C, NAV } from '@/lib/config';

it('💻 Places has Co-working spaces: seating, prices, hours, amenities and where it is; names unique per city', () => {
  const ns = C.cowork.f.map((f) => f.n);
  for (const n of ['name', 'brand', 'seats', 'dayRate', 'monthRate', 'hours', 'amen', 'rating', 'addr', 'city', 'sect', 'road', 'photo']) expect(ns).toContain(n);
  expect(C.cowork).toMatchObject({ unique: 'name', uniqueIn: 'city' });
});

it('🎵 Favourite Music is hidden in 💼 Work mode only', () => {
  const mus = NAV.find((n) => n.k === 'study')!.subs.find((s) => s.k === 'mus')!;
  expect(mus.hideIn).toBe('work');
  expect(mus.scope).toBeUndefined();
});
