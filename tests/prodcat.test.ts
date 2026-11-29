import { describe, expect, it } from 'vitest';
import { ASK_FIRST, C, NAV, PRODCAT_KEY } from '@/lib/config';
import { newProdCats } from '@/components/ProdCatSync';

describe('🛍️ product categories', () => {
  it('offers one shared list with GST rates and asks for product categories in budget and expense forms', () => {
    expect(C[PRODCAT_KEY].noScope).toBe(true);
    expect(C[PRODCAT_KEY].f.find((f) => f.n === 'gstRate')?.o).toContain('0');
    expect(NAV.find((page) => page.k === 'lists')?.subs.find((tab) => tab.k === PRODCAT_KEY)).toEqual({
      k: PRODCAT_KEY, t: 'Product Categories',
    });
    for (const k of ['bud', 'exp']) {
      expect(C[k].f.find((f) => f.n === 'pcatg')?.from).toEqual([[PRODCAT_KEY, 'name']]);
      expect(ASK_FIRST[k]).toContain('pcatg');
      expect(C[k].sections![0][1]).toContain('pcatg');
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
