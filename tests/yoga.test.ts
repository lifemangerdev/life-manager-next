import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { C, YOGA_TYPES } from '@/lib/config';

describe('yoga', () => {
  it('is the 6th Physical tab, after Exercises', async () => {
    const { Physical } = await import('@/components/pages/health');
    const html = renderToString(h(Physical));
    expect(html.indexOf('Yoga')).toBeGreaterThan(html.indexOf('Exercises'));
  });
  it('asks what a pose needs, not what a gym exercise does', () => {
    const names = C.yoga.f.map((x) => x.n);
    expect(names).toEqual(expect.arrayContaining(['name', 'sa', 'ptype', 'level', 'hold', 'breaths', 'sides', 'focus', 'benefits', 'steps', 'caution']));
    expect(names).not.toContain('via');
    expect(YOGA_TYPES).toContain('Breathing (pranayama)');
    expect(C.yoga.unique).toBe('name');
  });
});
