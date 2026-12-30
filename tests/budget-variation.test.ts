// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Plain T-shirt', share: 'Personal', cat: 'Clothing', brands: ['Uniqlo'], material: 'Cotton', ideal: 799, qty: 1, rec: 'Yearly', color: ['Black'] }] };
const add = vi.fn((k: string, r: any) => rows[k].push(r));
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('shares item details while keeping sizing independent', async () => {
  const { BUD_VAR_LOCK } = await import('@/lib/config');
  for (const n of ['name', 'cat', 'brands', 'ideal', 'rec', 'budgetType']) expect(BUD_VAR_LOCK).toContain(n);
  for (const n of ['photo', 'color', 'material', 'varOf', 'varType', 'varValue', 'cur']) expect(BUD_VAR_LOCK).not.toContain(n);
  for (const n of ['dimL', 'dimW', 'dimH', 'dimU', 'gross', 'tare', 'wt', 'wtU', 'vol', 'netVol', 'volU', 'baseUnit', 'baseQty', 'buyUnit', 'buyQty', 'buyQtyWork']) {
    expect(BUD_VAR_LOCK).not.toContain(n);
  }
});

it('uses a variation current price for base and purchase price, falling back for legacy variations', async () => {
  const { variationBuyPrice, variationBasePrice, preserveBudgetVariationDetails } = await import('@/components/pages/finance');
  expect(variationBuyPrice({ cur: 125, buyQty: 2 }, { cur: 80 })).toBe(250);
  expect(variationBuyPrice({ cur: '', buyQty: 2 }, { cur: 80 })).toBe(160);
  expect(variationBasePrice({ cur: 125, baseQty: 3 }, { cur: 80 })).toBe(375);
  expect(variationBasePrice({ cur: '', baseQty: 3 }, { cur: 80 })).toBe(240);
  expect(variationBasePrice({ cur: 125, baseQty: 3 }, { cur: 80, kind: 'Service' })).toBe('');
  expect(preserveBudgetVariationDetails({ color: ['Black'], material: ['Cotton'], dimL: 42 })).toEqual({
    color: ['Black'], material: ['Cotton'], dimL: 42,
  });
});

it('↳＋ Variation asks for one type/value, current price, and shares item details', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const originalBud = [...rows.bud];
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => { root.render(h(Crud as any, { k: 'bud', empty: '', editable: true, parentField: 'varOf', childLabel: 'variation' })); });
    const btn = [...el.querySelectorAll('button')].find((b) => /Variation/.test(b.textContent || '')) as HTMLElement;
    expect(btn).toBeTruthy();
    rows.bud.push(
      { id: 2, name: 'Cotton Shirt' },
      { id: 3, name: 'Archived T-shirt', arch: true },
    );
    await act(async () => { btn.click(); });
    const form = [...document.querySelectorAll('form')].pop()!;
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    const shown = [...form.querySelectorAll('[data-f]')].filter((x) => !x.classList.contains('pull-hidden') && !(x as HTMLElement).hidden).map((x) => (x as HTMLElement).dataset.f);
    expect(shown).toContain('varType');
    expect(shown).toContain('cur');
    expect((form.querySelector('[data-f="varValue"]') as HTMLElement).hidden).toBe(true);
    expect(shown).toContain('photo');
    expect(shown).not.toContain('color');
    expect(shown).not.toContain('material');
    expect(shown).not.toContain('dimL');
    expect(shown).not.toContain('name');
    expect(shown).not.toContain('ideal');
    await act(async () => {
      const variationType = form.elements.namedItem('varType') as HTMLSelectElement;
      variationType.value = 'Color';
      variationType.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 10));
      expect((form.querySelector('[data-f="varValue"]') as HTMLElement).hidden).toBe(false);
      (form.elements.namedItem('varValue') as HTMLInputElement).value = 'Red';
      (form.elements.namedItem('cur') as HTMLInputElement).value = '125';
      form.requestSubmit();
      await new Promise((r) => setTimeout(r, 50));
    });
    const v = add.mock.calls.map((c) => c[1]).find((r: any) => String(r.varOf) === '1')!;
    expect(v).toBeTruthy();
    expect(v).toMatchObject({ name: 'Plain T-shirt', cat: 'Clothing', ideal: 799, rec: 'Yearly', varType: 'Color', varValue: 'Red', cur: 125 });
  } finally {
    await act(async () => root.unmount());
    el.remove();
    rows.bud.splice(0, rows.bud.length, ...originalBud);
  }
});
