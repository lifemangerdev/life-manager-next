import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('☎️ an organization / vendor has a secondary contact number, after the first, in Other', () => {
  const ns = C.ven.f.map((f) => f.n);
  expect(ns.indexOf('phone2')).toBe(ns.indexOf('phone') + 1);
  const other = C.ven.sections!.find(([t]) => t.includes('Other'))![1];
  expect(other.indexOf('phone2')).toBe(other.indexOf('phone') + 1);
});

it('💬 a typed number becomes a WhatsApp / call number', async () => {
  const { waNumber } = await import('@/components/Crud');
  expect(waNumber('98765 43210')).toBe('919876543210');
  expect(waNumber('098765 43210')).toBe('919876543210');
  expect(waNumber('+44 20 7946 0958')).toBe('442079460958');
  expect(waNumber('0044 20 7946 0958')).toBe('442079460958');
});
