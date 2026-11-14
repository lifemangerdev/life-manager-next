import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('every kind of place asks city, state, country and PIN code (once each)', () => {
  for (const k of ['plc', 'sect', 'road', 'bldg', 'soc', 'hotel', 'pg', 'school', 'mall']) {
    const names = C[k].f.map((f) => f.n);
    for (const n of ['city', 'state', 'country', 'pin']) expect(names.filter((x) => x === n).length, `${k}.${n}`).toBe(1);
    for (const n of ['city', 'state', 'country']) expect(C[k].f.find((f) => f.n === n)!.hide, `${k}.${n} shown`).toBeFalsy();
  }
});
