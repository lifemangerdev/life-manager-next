import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('an expense form comes in Main, Qty & amount and Other boxes, every asked field in one', () => {
  const s = C.exp.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', '💵 Qty & amount', '🗂️ Other']);
  expect(s[0][1].filter((n) => n !== 'biz')).toEqual(['share', 'desc', 'date', 'time', 'cat', 'pcatg', 'nw']);
  expect(s[1][1].filter((n) => ['qty', 'unit', 'amt', 'bank', 'acct', 'debt', 'merch', 'brand'].includes(n))).toEqual(['qty', 'unit', 'amt', 'bank', 'acct', 'debt', 'merch', 'brand']);
  expect(s[2][1]).toEqual(['plc', 'tags', 'notes', 'att']);
  const listed = new Set(s.flatMap(([, ns]) => ns));
  expect(C.exp.f.filter((f) => !listed.has(f.n) && !f.hide).map((f) => f.n)).toEqual([]);
});
