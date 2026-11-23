import { expect, it } from 'vitest';
import { C, VISIT_STATUS } from '@/lib/config';

it('🧭 every Places tab asks Visit status: Want to visit, Visited or NA (near the top)', () => {
  expect(VISIT_STATUS).toEqual(['Want to visit', 'Visited', 'NA']);
  for (const k of ['plc', 'sect', 'road', 'bldg', 'soc', 'hotel', 'banq', 'pg', 'school', 'mall', 'metro', 'chowk', 'cowork']) {
    const v = C[k].f.find((x) => x.n === 'status');
    expect(v?.l, k).toBe('Visit status');
    expect(v?.o, k).toEqual(VISIT_STATUS);
    if (k !== 'plc') {
      expect(C[k].f.slice(1, 3).map((x) => x.n), k).toContain('status');
      if (C[k].sections) expect(C[k].sections![0][1].slice(1, 3), k).toContain('status');
    }
  }
});
