import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🔖 Money In takes tags (and filters by them), like Money Out', () => {
  expect(C.inc.f.find((f) => f.n === 'tags')).toMatchObject({ t: 'tags', opt: true, filter: true });
});
