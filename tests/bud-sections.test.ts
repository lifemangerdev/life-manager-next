import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('the budget form is in Main, Pricing and Others, and every field has a place', () => {
  const s = C.bud.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', '💰 Pricing', '🗂️ Others']);
  const main = s[0][1];
  expect(main.slice(0, 6)).toEqual(['share', 'biz', 'photo', 'name', 'important', 'urgent']);
  expect(main.slice(-2)).toEqual(['season', 'gender']);
  expect(s[1][1].filter((n) => /min|cur|ideal/.test(n))).toEqual(['minName', 'min', 'curName', 'cur', 'idealName', 'ideal']);
  expect(s[2][1].slice(0, 2)).toEqual(['__pics', 'notes']);
  // only fields the form never asks may be left out of the boxes
  const listed = new Set(s.flatMap(([, ns]) => ns));
  expect(C.bud.f.filter((f) => !listed.has(f.n) && !f.hide).map((f) => f.n)).toEqual([]);
});
