import { expect, test } from 'vitest';
import { C, ASK_FIRST } from '@/lib/config';

test('vendors take custom tags (filterable), a preferred star and an email asked straight away', () => {
  const f = (n: string) => C.ven.f.find((x) => x.n === n);
  expect(f('tags')?.t).toBe('tags');
  expect(f('tags')?.filter).toBe(true);
  expect(f('pref')?.t).toBe('checkbox');
  expect(f('email')?.t).toBe('email');
  expect(ASK_FIRST.ven).toContain('email');
});
