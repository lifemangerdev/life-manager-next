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

it('🤝 a vendor has a status: Active (working with us), Backup (can work with), Rejected (not working with), for filters', () => {
  const f = C.ven.f.find((x) => x.n === 'vstatus')!;
  expect(f).toMatchObject({ t: 'select', o: ['Active', 'Backup', 'Rejected'], filter: true });
  expect(['Active', 'Backup', 'Rejected'].map((v) => f.vic!(() => [], v))).toEqual(['✅', '🛟', '⛔']);
});

it('💻 a co-working space’s form: Main, Location, Contact info (linked contacts), Others; every field has a place', () => {
  const s = C.cowork.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', '📍 Location', '👥 Contact info', '💰 Pricing', '🕘 Working days & timings', '🗂️ Others']);
  expect(s[0][1]).toEqual(['name', 'status', 'brand', 'opStat', 'email', 'phone', 'phoneWho']);
  expect(s[1][1].slice(0, 5)).toEqual(['addr', 'sect', 'city', 'state', 'pin']);
  expect(s[2][1]).toEqual(['founder', 'salesMgr', 'commMgr', 'facMgr']);
  for (const n of s[2][1]) expect(C.cowork.f.find((f) => f.n === n)).toMatchObject({ t: 'ref', ref: 'con', addNew: 'contact' });
  expect(s[3][1]).toEqual(['monthRate', 'cabinRate', 'dayRate']);
  expect(C.cowork.f.find((f) => f.n === 'cabinRate')!.l).toContain('excl. taxes');
  expect(s[5][1][0]).toBe('tags');
  const listed = new Set(s.flatMap(([, ns]) => ns));
  expect(C.cowork.f.filter((f) => !listed.has(f.n) && !f.hide).map((f) => f.n)).toEqual([]);
});

it('🕘 co-working spaces and office buildings ask their working days, and one timing for all or each day’s own', () => {
  for (const k of ['cowork', 'bldg']) {
    const f = (n: string) => C[k].f.find((x) => x.n === n)!;
    expect(f('wdays'), k).toMatchObject({ t: 'multi', o: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] });
    expect(f('tOpen'), k).toMatchObject({ t: 'time', hideWhen: ['diffHours', ['on']] });
    expect(f('hMon'), k).toMatchObject({ showWhen: ['diffHours', ['on']] });
  }
});

it('🧴 Skin care and 👔 Grooming are hidden in 💼 Work mode', () => {
  const lists = NAV.find((n) => n.k === 'lists')!.subs;
  expect(lists.find((s) => s.k === 'skin')!.hideIn).toBe('work');
  expect(lists.find((s) => s.k === 'cloth')!.hideIn).toBe('work');
});
