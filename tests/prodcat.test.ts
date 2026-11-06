import { describe, expect, it } from 'vitest';
import { C, PRODUCT_CATS } from '@/lib/config';
import { newProdCats } from '@/components/ProdCatSync';

describe('🛍️ product categories', () => {
  it('are asked on budget items and expenses, right after the category', () => {
    for (const k of ['bud', 'exp']) {
      const f = C[k].f.find((x) => x.n === 'pcatg')!;
      expect(f).toMatchObject({ l: 'Product category', t: 'combo', opt: true, filter: true, create: 'product category' });
      expect(f.o).toEqual(PRODUCT_CATS);
    }
    const exp = C.exp.f.map((x) => x.n);
    expect(exp.indexOf('pcatg')).toBe(exp.indexOf('cat') + 1);
  });
  it('one typed on an item joins the list, once', () => {
    expect(newProdCats({ prodcat: [{ name: 'Stationery' }], bud: [{ pcatg: 'stationery' }, { pcatg: 'Gadgets' }], exp: [{ pcatg: 'gadgets' }] })).toEqual(['Gadgets']);
  });
});
