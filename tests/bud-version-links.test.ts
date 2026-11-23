import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🔗 a budget item’s ideal, current and minimum versions each take a link, after its name and brand', () => {
  const ns = C.bud.f.map((f) => f.n);
  for (const v of ['ideal', 'cur', 'min']) {
    const f = C.bud.f.find((x) => x.n === `${v}Url`)!;
    expect(f.t).toBe('url');
    expect(f.opt).toBe(true);
    expect(ns).toContain(`${v}Url`);
  }
  const pricing = C.bud.sections!.find(([t]) => t === '💰 Pricing')![1];
  expect(pricing.indexOf('idealUrl')).toBe(pricing.indexOf('idealBrand') + 1);
});
