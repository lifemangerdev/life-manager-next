import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('every kind of place asks city, state, country and PIN code (once each)', () => {
  for (const k of ['plc', 'sect', 'road', 'bldg', 'soc', 'hotel', 'pg', 'school', 'mall']) {
    const names = C[k].f.map((f) => f.n);
    for (const n of ['city', 'state', 'country', 'pin']) expect(names.filter((x) => x === n).length, `${k}.${n}`).toBe(1);
    for (const n of ['city', 'state', 'country']) expect(C[k].f.find((f) => f.n === n)!.hide, `${k}.${n} shown`).toBeFalsy();
  }
});

it('the sector / locality form: Main (name, address, sub-locality of), Location info (city, PIN, state, country, borders with), Other (tags, notes, photo)', () => {
  expect(C.sect.sections).toEqual([['📝 Main', ['name', 'eclass', 'status', 'loc', 'parent', 'kids']], ['📍 Location info', ['city', 'pin', 'state', 'country', 'borders']], ['🗂️ Other', ['tags', 'notes', 'photo', '__pics']]]);
  expect(C.sect.f.find((f) => f.n === 'loc')).toMatchObject({ l: 'Address', maps: true });
  expect(C.sect.f.find((f) => f.n === 'parent')!.l).toBe('Sub-locality of');
  expect(C.sect.f.find((f) => f.n === 'borders')!.l).toBe('Borders with');
  expect(C.sect.f.find((f) => f.n === 'tags')).toMatchObject({ t: 'tags' });
});

it('every kind of place asks its economic class, right after the name', () => {
  for (const k of ['plc', 'sect', 'road', 'bldg', 'soc', 'hotel', 'pg', 'school', 'mall', 'metro', 'chowk', 'cowork']) {
    const f = C[k].f;
    expect(f.filter((x) => x.n === 'eclass').length, k).toBe(1);
    expect(f[1].n, k).toBe('eclass');
    expect(f[1]).toMatchObject({ t: 'multi', o: ['Upper class', 'Upper-middle class', 'Middle class', 'Lower-middle class', 'Lower class'], filter: true });
    // (a co-working space's Main is name, brand, email and contact number: its economic class is under Others)
    if (C[k].sections && k !== 'cowork') expect(C[k].sections![0][1].slice(0, 2), k).toEqual(['name', 'eclass']);
  }
});

it('office buildings, residentials, hotels and malls ask their real estate developer, from Organization', () => {
  for (const k of ['bldg', 'soc', 'hotel', 'mall']) {
    expect(C[k].f.filter((f) => f.n === 'dev').length, k).toBe(1);
    expect(C[k].f.find((f) => f.n === 'dev'), k).toMatchObject({ t: 'ref', ref: 'ven', search: true, addNew: 'organization' });
  }
  for (const k of ['plc', 'sect', 'road', 'pg', 'school', 'metro', 'room']) expect(C[k].f.some((f) => f.n === 'dev'), k).toBe(false);
  // rooms are inside your places: no economic class or address of their own
  expect(C.room.f.some((f) => f.n === 'eclass' || f.n === 'addr')).toBe(false);
});
