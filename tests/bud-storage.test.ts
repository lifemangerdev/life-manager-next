import { describe, expect, it } from 'vitest';
import { C } from '@/lib/config';

describe('a budget item that is a storage', () => {
  const f = (n: string) => C.bud.f.find((x) => x.n === n)!;
  it('asks whether it is one, then where it is kept and what is inside', () => {
    expect(f('isBag').t).toBe('checkbox');
    expect(f('inside').showWhen).toEqual(['isBag', ['on']]);
    expect(f('bagKept').showWhen).toEqual(['isBag', ['on']]);
    expect(f('inside').links?.[0][0]).toBe('bud');
  });
  it('links back from Lists › Bags', () => expect(C.bag.f.find((x) => x.n === 'bud')?.ref).toBe('bud'));
});
