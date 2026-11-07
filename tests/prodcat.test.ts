import { describe, expect, it } from 'vitest';
import { C, PRODUCT_CATS } from '@/lib/config';
import { newProdCats } from '@/components/ProdCatSync';

describe('🛍️ product categories', () => {
  it('are asked on budget items and expenses, right after the category', () => {
    for (const k of ['bud', 'exp']) {
      const f = C[k].f.find((x) => x.n === 'pcatg')!;
      expect(f).toMatchObject({ l: 'Product category', t: 'chips', opt: true, filter: true });
      expect(f.o).toEqual(PRODUCT_CATS);
    }
    const exp = C.exp.f.map((x) => x.n);
    expect(exp.indexOf('pcatg')).toBe(exp.indexOf('cat') + 1);
  });
  it('one typed on an item joins the list, once', () => {
    expect(newProdCats({ prodcat: [{ name: 'Stationery' }], bud: [{ pcatg: ['stationery', 'Gadgets'] }, { pcatg: 'Gifts' }], exp: [{ pcatg: ['gadgets'] }] })).toEqual(['Gadgets', 'Gifts']);
  });
});

describe('vendors and product categories', () => {
  it('a vendor asks its product categories, right after its category, and new ones join the list', () => {
    const names = C.ven.f.map((x) => x.n);
    expect(names.indexOf('pcatg')).toBe(names.indexOf('vcat') + 1);
    expect(newProdCats({ prodcat: [], ven: [{ pcatg: ['Stationery'] }] })).toEqual(['Stationery']);
  });
});
