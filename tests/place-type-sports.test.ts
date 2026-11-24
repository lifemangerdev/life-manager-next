import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🏟️ a place can be a Sports area', () => {
  const o = C.plc.f.find((f) => f.n === 'ptype')!.o as string[];
  expect(o).toContain('Sports area');
  expect(o.at(-1)).toBe('Other');
});
