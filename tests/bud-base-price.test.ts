// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { BUD_VAR_OWN, C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const potato = { id: 2, name: 'Potato', share: 'Personal', cat: 'Diet › Grocery', kind: 'Goods', cur: 100, baseQty: 100, baseUnit: 'g', buyQty: 2, buyUnit: 'kg', basePrice: 10000, buyPrice: 200 };
const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Cornstarch spoon', share: 'Personal', cat: 'Kitchen', cur: 1.65, baseQty: 1, baseUnit: 'spoon', buyQty: 100, buyUnit: 'pack' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off', readOnly: false };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const typeInto = async (input: HTMLInputElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

beforeEach(() => {
  localStorage.clear();
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
});

it('📏 Base unit price is worked out from unit conversion in the form and locked', () => {
  const f = C.bud.f.find((x) => x.n === 'basePrice')!;
  expect(f.l).toBe('Base unit price');
  expect(f.mul).toBeUndefined();
  expect(typeof f.calc).toBe('function');
  expect(f.calc!(potato)).toBe(10);
  expect(f.calc!({ ...potato, baseQty: 250 })).toBe(25);
  expect(f.m).toBe(true);
  expect(f.noCol).toBe(true);
  expect(f.hideWhen).toEqual([['kind', ['Service']], ['payType', ['Free']]]);
  // the list's amount (totals, sorting) is still the Total amount, and Purchase price keeps its formula
  expect(C.bud.f.find((x) => x.mul)!.n).toBe('lim');
  expect(C.bud.f.find((x) => x.n === 'buyPrice')!.mul).toEqual(['buyQty', 'cur']);
  const sec = C.bud.sections!.flatMap(([, ns]) => ns);
  expect(sec.indexOf('basePrice')).toBe(sec.indexOf('buyPrice') + 1);
  expect(BUD_VAR_OWN).toContain('basePrice');
});

it('📏 Budget gallery cards show Base unit price from unit conversion (spoon unchanged, potato ₹10)', async () => {
  localStorage.setItem('lifemgr-view-bud', 'gallery');
  rows.bud = [
    { id: 1, name: 'Cornstarch spoon', share: 'Personal', cat: 'Kitchen', cur: 1.65, baseQty: 1, baseUnit: 'spoon', buyQty: 100, buyUnit: 'pack' },
    potato,
  ];
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  const dts = [...el.querySelectorAll('dt')].map((d) => d.parentElement?.textContent || '');
  const baseRows = dts.filter((t) => t.includes('📏 Base unit price'));
  expect(baseRows.length).toBe(2);
  expect(baseRows.some((t) => t.includes('₹1.65') && t.includes('for 1 spoon'))).toBe(true);
  expect(baseRows.some((t) => t.includes('₹10') && t.includes('for 100 g') && !t.includes('10,000'))).toBe(true);
  expect(dts.find((t) => t.includes('🧾 Purchase price') && t.includes('₹200'))).toBeTruthy();
  expect(dts.find((t) => t.includes('⚖️ Price per base unit') && t.includes('₹0.10 / g'))).toBeTruthy();
  await act(async () => { root.unmount(); });
  el.remove();
});

it('🥔 Potato item page shows Current price ₹100 / kg, Base unit price ₹10 (for 100 g) and Purchase price ₹200', async () => {
  const { BudgetItemPage } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(BudgetItemPage, { b: potato, onClose() {} })); });
  const txt = el.textContent || '';
  expect(txt).toContain('🛒 Current price: ₹100 / kg');
  expect(txt).toContain('📏 Base unit price: ₹10');
  expect(txt).toContain('(for 100 g)');
  expect(txt).toContain('🧾 Purchase price: ₹200');
  expect(txt).not.toContain('₹10,000');
  await act(async () => { root.unmount(); });
  el.remove();
});

it('🧮 Edit form recalculates Base unit price live from cur, baseQty, baseUnit and buyUnit', async () => {
  rows.bud = [potato];
  localStorage.setItem('lifemgr-view-bud', 'gallery');
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k: 'bud', editable: true })); });
  await act(async () => { (el.querySelector('button[title="Edit"]') as HTMLButtonElement).click(); });
  const form = el.querySelector('form') as HTMLFormElement;
  expect(form).toBeTruthy();
  const input = (n: string) => form.elements.namedItem(n) as HTMLInputElement;

  // even though the stored basePrice was 10000, opening the form works out the right ₹10 (and ₹200 purchase price)
  expect(input('basePrice').value).toBe('10');
  expect(input('basePrice').readOnly).toBe(true);
  expect(input('buyPrice').value).toBe('200');

  await typeInto(input('baseQty'), '250');
  expect(input('basePrice').value).toBe('25');

  // same 250 g expressed in kg (baseQty 0.25, baseUnit kg) costs the same ₹25
  await typeInto(input('baseUnit'), 'kg');
  expect(input('basePrice').value).toBe('25000');
  await typeInto(input('baseQty'), '0.25');
  expect(input('basePrice').value).toBe('25');

  // clearing current price unlocks the field for manual entry
  await typeInto(input('cur'), '');
  expect(input('basePrice').readOnly).toBe(false);

  await act(async () => { root.unmount(); });
  el.remove();
});

it('🎨 Variations use the same conversion-based Base unit price (and legacy fallback)', async () => {
  const { variationBasePrice, variationBuyPrice } = await import('@/components/pages/finance');
  expect(variationBasePrice({ cur: 125, baseQty: 3 }, { cur: 80 })).toBe(375);
  expect(variationBasePrice({ cur: '', baseQty: 3 }, { cur: 80 })).toBe(240);
  expect(variationBasePrice({ cur: 125, baseQty: 3 }, { cur: 80, kind: 'Service' })).toBe('');
  expect(variationBuyPrice({ cur: 125, buyQty: 2 }, { cur: 80 })).toBe(250);
  expect(variationBasePrice({ cur: '' }, potato)).toBe(10);
  expect(variationBasePrice({ cur: 50 }, potato)).toBe(5);
});
