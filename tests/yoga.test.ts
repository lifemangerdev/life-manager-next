import { describe, expect, it } from 'vitest';
import { C, YOGA_TYPES } from '@/lib/config';

describe('yoga', () => {
  it('is the 6th Physical tab, after Exercises', async () => {
    const { readFileSync } = await import('node:fs');
    const tabs = readFileSync('components/pages/health.tsx', 'utf8').match(/export function Physical\(\) \{\n  return <Tabbed[^\n]*/)![0];
    expect(tabs.indexOf("'🧘 Yoga'")).toBeGreaterThan(tabs.indexOf("'🏋️ Exercises'"));
    expect(tabs.indexOf("'🏋️ Exercises'")).toBeGreaterThan(0);
  });
  it('asks what a pose needs, not what a gym exercise does', () => {
    const names = C.yoga.f.map((x) => x.n);
    expect(names).toEqual(expect.arrayContaining(['name', 'sa', 'ptype', 'level', 'hold', 'breaths', 'sides', 'focus', 'benefits', 'steps', 'caution']));
    expect(names).not.toContain('via');
    expect(YOGA_TYPES).toContain('Breathing (pranayama)');
    expect(C.yoga.unique).toBe('name');
  });
});
