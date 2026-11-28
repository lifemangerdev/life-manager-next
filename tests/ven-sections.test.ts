import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('a vendor form comes in Main and Other boxes, every asked field in one', () => {
  const s = C.ven.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', '🌐 Social media', '🗂️ Other']);
  expect(s[1][1]).toEqual(['ig', 'xl', 'li']);
  expect(s[0][1].filter((n) => n !== 'biz')).toEqual(['name', 'orgType', 'logo', 'share', 'wcat', 'vstatus', 'lstat', 'vcat', 'bnature', 'pref', 'offVis', 'offVisOn']);
  expect(s[2][1].filter((n) => ['addr', 'bldg', 'tags', '__pics', 'notes'].includes(n))).toEqual(['addr', 'bldg', 'tags', '__pics', 'notes']);
  // 🏢 the building, from Lists › Places › Office buildings (a new one can be added right there)
  expect(C.ven.f.find((f) => f.n === 'bldg')).toMatchObject({ t: 'ref', ref: 'bldg', addNew: 'office building' });
  const listed = new Set(s.flatMap(([, ns]) => ns));
  expect(C.ven.f.filter((f) => !listed.has(f.n) && !f.hide).map((f) => f.n)).toEqual([]);
});

it('vendor form asks the sector / locality, linked to Places › Sector / locality', () => {
  expect(C.ven.f.find((f) => f.n === 'sect')).toMatchObject({ t: 'ref', ref: 'sect', addNew: 'sector' });
  const other = C.ven.sections![2][1];
  expect(other.indexOf('sect')).toBe(other.indexOf('bldg') - 1);
});

it('an organization / vendor asks its business natures (pick one or more, or type your own), in Main', () => {
  expect(C.ven.f.find((f) => f.n === 'bnature')).toMatchObject({ t: 'chips', filter: true });
  expect(C.ven.f.find((f) => f.n === 'bnature')!.o).toEqual(expect.arrayContaining(['Manufacturer', 'Retailer', 'Service provider', 'Real estate developer']));
  const main = C.ven.sections![0][1];
  expect(main.indexOf('bnature')).toBe(main.indexOf('vcat') + 1);
});
