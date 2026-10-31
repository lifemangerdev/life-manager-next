import { describe, expect, it } from 'vitest';
import { pct, schCompletion } from '@/lib/schstats';

describe('schedule completion', () => {
  const rows = [
    { id: 1, cat: 'Health', sub: [{ t: 'a', d: true }, { t: 'b', d: true }] },
    { id: 2, cat: 'Health', sub: [{ t: 'c', d: true }, { t: 'd' }] },
    { id: 3, cat: 'Work' },
    { id: 4, cat: 'Work' },
  ];
  it('counts main and sub activities, overall and by category', () => {
    const c = schCompletion(rows, new Set(['3']), (r) => r.cat);
    expect(c.main).toEqual({ done: 2, total: 4 });
    expect(c.missed).toBe(0);
    expect(schCompletion([{ id: 3, missed: true }], new Set(['3']), () => 'x')).toMatchObject({ missed: 1, main: { done: 0, total: 1 } });
    expect(c.sub).toEqual({ done: 3, total: 4 });
    expect(c.cats.find((x) => x.cat === 'Health')).toMatchObject({ main: { done: 1, total: 2 }, sub: { done: 3, total: 4 } });
    expect(c.cats.find((x) => x.cat === 'Work')).toMatchObject({ main: { done: 1, total: 2 }, sub: { done: 0, total: 0 } });
  });
  it('gives 0% with nothing to count', () => {
    expect(pct({ done: 0, total: 0 })).toBe(0);
    expect(pct({ done: 1, total: 4 })).toBe(25);
  });
});
