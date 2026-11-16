import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('☎️ an organization / vendor has a secondary contact number, after the first, in Other', () => {
  const ns = C.ven.f.map((f) => f.n);
  expect(ns.indexOf('phone2')).toBe(ns.indexOf('phone') + 1);
  const other = C.ven.sections!.find(([t]) => t.includes('Other'))![1];
  expect(other.indexOf('phone2')).toBe(other.indexOf('phone') + 1);
});
