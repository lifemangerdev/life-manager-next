import { describe, expect, it } from 'vitest';
import { applyFilters } from '@/components/Crud';
import { C } from '@/lib/config';

const at = (d: string) => new Date(`${d}T10:00:00`).toISOString();
const rows = [
  { id: 1, name: 'Amul', created: at('2026-10-01'), edited: at('2026-11-05') },
  { id: 2, name: 'Blinkit', created: at('2026-11-02') },
  { id: 3, name: 'Croma', created: at('2026-09-15'), edited: at('2026-09-20') },
];
const ids = (flt: any) => applyFilters(C.ven.f, rows, flt, () => [], false).map((r: any) => r.id);

describe('🆕 added on / ✏️ edited on filters', () => {
  it('keep what was added between two dates', () => expect(ids({ __cf: '2026-10-01', __ct: '2026-11-30' })).toEqual([1, 2]));
  it('keep what was edited between two dates (never edited counts as when it was added)', () => expect(ids({ __ef: '2026-11-01' })).toEqual([1, 2]));
  it('can be turned around', () => expect(ids({ __cf: '2026-10-01', __not___c: '1' })).toEqual([3]));
});
