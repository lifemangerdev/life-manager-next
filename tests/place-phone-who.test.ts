import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('👤 places with a contact number also ask whose it is (just text, not a contact), right after it', () => {
  for (const k of ['hotel', 'pg', 'school', 'mall', 'cowork']) {
    const ns = C[k].f.map((f) => f.n);
    expect(ns.indexOf('phoneWho'), k).toBe(ns.indexOf('phone') + 1);
    expect(C[k].f.find((f) => f.n === 'phoneWho')!.t, k).toBe('text');
    const sec = C[k].sections!.find(([, xs]) => xs.includes('phone'))![1];
    expect(sec.indexOf('phoneWho'), k).toBe(sec.indexOf('phone') + 1);
  }
});
