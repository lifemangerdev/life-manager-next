import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('💼 a contact’s Professional Relationship keeps its name, Personal contact or not', () => {
  const f = C.con.f.find((x) => x.n === 'bizRel')!;
  expect(f.l).toBe('Professional Relationship');
  expect(f.labelWhen).toBeUndefined();
});
