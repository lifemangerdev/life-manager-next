import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🥗 a dish asks: Vegetarian or eggetarian? (in Main, after the photo)', () => {
  const f = C.dish.f.find((x) => x.n === 'vegt')!;
  expect(f).toMatchObject({ t: 'select', o: ['🟢 Vegetarian', '🟡 Eggetarian'], filter: true });
  expect(f.opt).toBeFalsy();
  expect(C.dish.sections![0][1].slice(0, 3)).toEqual(['name', 'photo', 'vegt']);
});
