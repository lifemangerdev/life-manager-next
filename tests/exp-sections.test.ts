import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('an expense form comes in Main, Qty & amount and Other boxes, every asked field in one', () => {
  const s = C.exp.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', '💵 Qty & amount', '🗂️ Other']);
  expect(s[0][1].filter((n) => n !== 'biz')).toEqual(['share', 'wcat', 'desc', 'date', 'time', 'cat', 'pcatg', 'rm', 'rmType', 'rmFor', 'nw', 'tags']);
  expect(s[1][1].filter((n) => ['qty', 'unit', 'amt', 'bank', 'acct', 'debt', 'merch', 'brand'].includes(n))).toEqual(['qty', 'unit', 'amt', 'bank', 'acct', 'debt', 'merch', 'brand']);
  expect(s[2][1]).toEqual(['plc', 'room', 'notes', 'att']);
  expect(s[1][1].slice(0, 6)).toEqual(['qty', 'unit', 'amt', 'gstInclusive', 'gstRate', '__gstPreview']);
  const listed = new Set(s.flatMap(([, ns]) => ns));
  expect(C.exp.f.filter((f) => !listed.has(f.n) && !f.hide).map((f) => f.n)).toEqual([]);
});
