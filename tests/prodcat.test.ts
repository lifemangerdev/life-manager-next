import { describe, expect, it } from 'vitest';
import { C, PRODUCT_CATS } from '@/lib/config';
import { newProdCats } from '@/components/ProdCatSync';

describe('🛍️ product categories', () => {
  it('is no longer asked on budgets, expenses or vendors', () => {
    for (const k of ['bud', 'exp', 'ven']) expect(C[k].f.some((f) => f.n === 'pcatg')).toBe(false);
    for (const k of ['bud', 'exp']) {
      expect(C[k].sections![0][1]).toContain('tags');
      expect(C[k].sections!.slice(1).flatMap(([, names]) => names)).not.toContain('tags');
    }
  });
  it('one typed on an item joins the list, once', () => {
    expect(newProdCats({ prodcat: [{ name: 'Stationery' }], bud: [{ pcatg: ['stationery', 'Gadgets'] }, { pcatg: 'Gifts' }], exp: [{ pcatg: ['gadgets'] }] })).toEqual(['Gadgets', 'Gifts']);
  });
});

describe('vendors and product categories', () => {
  it('legacy vendor product categories can still be read without asking the field', () => {
    const names = C.ven.f.map((x) => x.n);
    expect(names).not.toContain('pcatg');
    expect(newProdCats({ prodcat: [], ven: [{ pcatg: ['Stationery'] }] })).toEqual(['Stationery']);
  });
});
