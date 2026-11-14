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
  expect(C.sect.sections).toEqual([['📝 Main', ['name', 'loc', 'parent']], ['📍 Location info', ['city', 'pin', 'state', 'country', 'borders']], ['🗂️ Other', ['tags', 'notes', 'photo', '__pics']]]);
  expect(C.sect.f.find((f) => f.n === 'loc')).toMatchObject({ l: 'Address', maps: true });
  expect(C.sect.f.find((f) => f.n === 'parent')!.l).toBe('Sub-locality of');
  expect(C.sect.f.find((f) => f.n === 'borders')!.l).toBe('Borders with');
  expect(C.sect.f.find((f) => f.n === 'tags')).toMatchObject({ t: 'tags' });
});
