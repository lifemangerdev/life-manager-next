import { describe, expect, it } from 'vitest';
import { C } from '@/lib/config';

describe('🚦 Chowks', () => {
  it('a chowk has a type, signal, the roads that meet there, traffic and where it is; names are unique per city', () => {
    const ns = C.chowk.f.map((f) => f.n);
    for (const n of ['name', 'ctype', 'signal', 'roads', 'traffic', 'addr', 'city', 'sect', 'road', 'photo', 'notes']) expect(ns).toContain(n);
    expect(C.chowk.f.find((f) => f.n === 'roads')).toMatchObject({ ref: 'road', many: true });
    expect(C.chowk.unique).toBe('name');
    expect(C.chowk.uniqueIn).toBe('city');
  });
});
