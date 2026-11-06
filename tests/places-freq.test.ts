import { describe, expect, it } from 'vitest';
import { C } from '@/lib/config';

describe('places you visit often', () => {
  it('asks Visit frequently?, and the Places page has a tab for them', async () => {
    expect(C.plc.f.find((x) => x.n === 'freq')).toMatchObject({ t: 'checkbox', l: 'Visit frequently?' });
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/pages/lists.tsx', 'utf8')).toContain("flagTab={['freq', '⭐ Frequently visited']}");
  });
});
