import { describe, expect, it } from 'vitest';
import { C, YOGA_TYPES } from '@/lib/config';

describe('yoga', () => {
  it('is inside Exercises, beside Physical exercises (not a tab of its own)', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('components/pages/health.tsx', 'utf8');
    const tabs = src.match(/export function Physical\(\) \{\n  return <Tabbed[^\n]*/)![0];
    expect(tabs).not.toContain('Yoga');
    expect(tabs).toContain('<AllExercises');
    expect(src).toMatch(/function AllExercises[\s\S]*🧘 Yoga[\s\S]*💪 Physical exercises/);
  });
  it('asks what a pose needs, not what a gym exercise does', () => {
    const names = C.yoga.f.map((x) => x.n);
    expect(names).toEqual(expect.arrayContaining(['name', 'sa', 'ptype', 'level', 'hold', 'breaths', 'sides', 'focus', 'benefits', 'steps', 'caution']));
    expect(names).not.toContain('via');
    expect(YOGA_TYPES).toContain('Breathing (pranayama)');
    expect(C.yoga.unique).toBe('name');
  });
});
