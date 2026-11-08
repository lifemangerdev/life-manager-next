import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('a budget item\'s weight can be in ml (or litres) too', () => {
  expect(C.bud.f.find((f) => f.n === 'wtU')?.o).toEqual(['kg', 'g', 'lb', 'ml', 'litre']);
});
