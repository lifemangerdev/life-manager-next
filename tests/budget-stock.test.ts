import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { budHave, budNeed, haveStock, stockAs, stockText } from '@/lib/budstock';

it('a budget item is in stock only when what you have covers its qty', () => {
  const a = { name: 'A', qty: '3' };
  expect(budNeed(a)).toBe(3);
  expect(haveStock(a, 2)).toEqual({ have: 2, stock: false });
  expect(haveStock(a, 3)).toEqual({ have: 3, stock: true });
  expect(haveStock(a, 5)).toEqual({ have: 5, stock: true });
  // for both: personal and work qty together
  expect(budNeed({ qty: '2', qtyWork: '4', share: 'Both' })).toBe(6);
  // no qty: one
  expect(budNeed({})).toBe(1);
  // saved before the count: all there when it was in stock, else none
  expect(budHave({ qty: '3', stock: true })).toBe(3);
  expect(budHave({ qty: '3', stock: false })).toBe(0);
  expect(budHave({ qty: '3', stock: true, have: 1 })).toBe(1);
  expect(stockText({ qty: '3', have: 2 })).toBe('2 / 3');
  // a plain in / out (bulk edit, linked software): all of it, or none
  expect(stockAs({ qty: '3', have: 1 }, true)).toEqual({ have: 3, stock: true });
  expect(stockAs({ qty: '3', have: 1 }, false)).toEqual({ have: 0, stock: false });
  // the form asks the count; the in / out flag is worked out
  expect(C.bud.f.find((f) => f.n === 'have')!.t).toBe('number');
  expect(C.bud.f.find((f) => f.n === 'stock')!.hide).toBe(true);
});
