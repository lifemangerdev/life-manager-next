import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('the budget form is in Main, Product info, Pricing and Others, and every field has a place', () => {
  const s = C.bud.sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', '📦 Product info', '💰 Pricing', '🏭 Fixed asset', '🗂️ Others']);
  expect(s[1][1].slice(0, 3)).toEqual(['kind', 'material', 'color']);
  const main = s[0][1];
  // 🎨 Variation of first (a variation needs only its photo and colour)
  expect(main.slice(0, 8)).toEqual(['varOf', 'share', 'biz', 'photo', 'name', 'relOf', 'important', 'urgent']);
  expect(main.slice(-2)).toEqual(['season', 'gender']);
  expect(s[2][1].filter((n) => /min|cur|ideal/.test(n))).toEqual(['minName', 'minBrand', 'minUrl', 'min', 'curName', 'curBrand', 'curUrl', 'cur', 'idealName', 'idealBrand', 'idealUrl', 'ideal']);
  expect(s[4][1].slice(0, 2)).toEqual(['__pics', 'notes']);
  // only fields the form never asks may be left out of the boxes
  const listed = new Set(s.flatMap(([, ns]) => ns));
  expect(C.bud.f.filter((f) => !listed.has(f.n) && !f.hide).map((f) => f.n)).toEqual([]);
});
