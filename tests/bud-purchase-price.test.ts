import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { money } from '@/lib/util';

it('🛒 a small price keeps its paise (₹1.65, not ₹2); big amounts stay whole', () => {
  expect(money(1.65)).toBe('₹1.65');
  expect(money(2)).toBe('₹2');
  expect(money(1234.56)).toBe('₹1,235');
});

it('🧾 Purchase price = purchase unit value × current price, worked out in the form', () => {
  const f = C.bud.f.find((x) => x.n === 'buyPrice')!;
  expect(f.mul).toEqual(['buyQty', 'cur']);
  // the list's amount (totals, sorting) is still the Total amount
  expect(C.bud.f.find((x) => x.mul)!.n).toBe('lim');
  const sec = C.bud.sections!.flatMap(([, ns]) => ns);
  expect(sec.indexOf('buyPrice')).toBe(sec.indexOf('buyQtyWork') + 1);
});
