// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import {
  budgetBaseUnitPrice, budgetPricePerBaseUnit, budgetUnitPriceText, conversionFactor, formatRecipeCost, formatUnitPrice,
  ingredientCostForRecipe, pricePerBaseUnit, unitCategory,
} from '@/lib/baseUnitPrice';
import { basePrice, dishCost } from '@/lib/dishes';
import { BUD_VAR_OWN, C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('⚖️ converts purchase units into base units: kg → g, L/litre → ml/mL, pcs/piece', () => {
  expect(conversionFactor('kg', 'g')).toBe(1000);
  expect(conversionFactor('g', 'kg')).toBe(0.001);
  expect(conversionFactor('KG', 'g')).toBe(1000);
  expect(conversionFactor('L', 'mL')).toBe(1000);
  expect(conversionFactor('litre', 'ml')).toBe(1000);
  expect(conversionFactor('ml', 'L')).toBe(0.001);
  expect(conversionFactor('pcs', 'piece')).toBe(1);
  expect(conversionFactor('piece', 'pcs')).toBe(1);
  expect(conversionFactor('pack', 'pack')).toBe(1); // same custom unit

  expect(unitCategory('kg')).toBe('weight');
  expect(unitCategory('L')).toBe('volume');
  expect(unitCategory('mL')).toBe('volume');
  expect(unitCategory('pcs')).toBe('count');
  expect(unitCategory('pack')).toBeNull();
});

it('🍅 1 kg tomato for Rs. 100 in base unit g → ₹0.10 per g, and 15 g costs ₹1.50', () => {
  const per = pricePerBaseUnit({ purchasePrice: 100, purchaseQty: 1, purchaseUnit: 'kg', baseUnit: 'g' });
  expect(per).toBeCloseTo(0.1, 12);
  const cost = ingredientCostForRecipe(per, 15);
  expect(cost).toBeCloseTo(1.5, 12);
  expect(formatRecipeCost(cost)).toBe('₹1.50');
});

it('🥛 works for litres → mL and 🥚 pieces: price per base unit × recipe amount', () => {
  // 2 L milk for ₹130 → 2000 ml → ₹0.065/ml; 250 ml → ₹16.25
  const milkPer = pricePerBaseUnit({ purchasePrice: 130, purchaseQty: 2, purchaseUnit: 'litre', baseUnit: 'ml' });
  expect(milkPer).toBeCloseTo(0.065, 12);
  expect(formatRecipeCost(ingredientCostForRecipe(milkPer, 250))).toBe('₹16.25');

  // 12 pcs for ₹120 → ₹10 per piece; 3 pieces → ₹30.00
  const eggPer = pricePerBaseUnit({ purchasePrice: 120, purchaseQty: 12, purchaseUnit: 'pcs', baseUnit: 'piece' });
  expect(eggPer).toBe(10);
  expect(formatRecipeCost(ingredientCostForRecipe(eggPer, 3))).toBe('₹30.00');
});

it('🌿 yieldPercent defaults to 100 and adjusts usable quantity when set', () => {
  const base = { purchasePrice: 100, purchaseQty: 1, purchaseUnit: 'kg', baseUnit: 'g' };
  expect(pricePerBaseUnit(base)).toBeCloseTo(0.1, 12);
  expect(pricePerBaseUnit({ ...base, yieldPercent: 100 })).toBeCloseTo(0.1, 12);
  expect(pricePerBaseUnit({ ...base, yieldPercent: null })).toBeCloseTo(0.1, 12);

  // 80% yield: 1000 g bought → 800 g usable → ₹0.125 per usable g (raw-cost equivalent: 15 g usable needs 18.75 g raw at ₹0.1/g = ₹1.875)
  const per80 = pricePerBaseUnit({ ...base, yieldPercent: 80 });
  expect(per80).toBeCloseTo(0.125, 12);
  expect(formatUnitPrice(per80)).toBe('₹0.125');
  const cost15 = ingredientCostForRecipe(per80, 15);
  expect(cost15).toBeCloseTo(1.875, 12);
  expect(formatRecipeCost(cost15)).toBe('₹1.88'); // rounded only at display
});

it('🎯 keeps unit cost at high precision (never rounds to 2 decimals early)', () => {
  // ₹33 for 1 kg → ₹0.033/g; 500 g costs ₹16.50 (rounding per-g to ₹0.03 early would wrongly give ₹15.00)
  const per = pricePerBaseUnit({ purchasePrice: 33, purchaseQty: 1, purchaseUnit: 'kg', baseUnit: 'g' });
  expect(per).toBeCloseTo(0.033, 12);
  expect(per).not.toBe(0.03);
  expect(formatRecipeCost(ingredientCostForRecipe(per, 500))).toBe('₹16.50');

  const third = pricePerBaseUnit({ purchasePrice: 100, purchaseQty: 3, purchaseUnit: 'kg', baseUnit: 'g' });
  expect(third).toBeCloseTo(100 / 3000, 15);
  expect(formatUnitPrice(third)).toBe('₹0.033333');
  expect(ingredientCostForRecipe(third, 1500)).toBeCloseTo(50, 10);
});

it('🛡️ guards division by zero, negative prices/quantities, invalid yield and mismatched units', () => {
  const ok = { purchasePrice: 100, purchaseQty: 1, purchaseUnit: 'kg', baseUnit: 'g' };
  expect(() => pricePerBaseUnit({ ...ok, purchaseQty: 0 })).toThrow(/zero/i);
  expect(() => pricePerBaseUnit({ ...ok, purchaseQty: -2 })).toThrow(/negative/i);
  expect(() => pricePerBaseUnit({ ...ok, purchasePrice: -10 })).toThrow(/negative/i);
  expect(() => pricePerBaseUnit({ ...ok, purchasePrice: NaN })).toThrow(/valid number/i);
  expect(() => pricePerBaseUnit({ ...ok, purchaseQty: Infinity })).toThrow(/valid number/i);
  for (const y of [0, -5, NaN]) expect(() => pricePerBaseUnit({ ...ok, yieldPercent: y })).toThrow(/Yield percent/i);
  // yields above 100 (e.g. rice swelling when cooked) are allowed
  expect(pricePerBaseUnit({ ...ok, yieldPercent: 200 })).toBeCloseTo(0.05, 12);
  expect(() => pricePerBaseUnit({ ...ok, purchaseUnit: '' })).toThrow(/required/i);
  expect(() => pricePerBaseUnit({ ...ok, baseUnit: ' ' })).toThrow(/required/i);

  expect(() => conversionFactor('kg', 'ml')).toThrow(/mismatch/i);
  expect(() => conversionFactor('L', 'g')).toThrow(/mismatch/i);
  expect(() => conversionFactor('pcs', 'kg')).toThrow(/mismatch/i);
  expect(() => conversionFactor('pack', 'g')).toThrow(/mismatch/i);

  expect(() => ingredientCostForRecipe(-0.1, 15)).toThrow(/negative/i);
  expect(() => ingredientCostForRecipe(0.1, -15)).toThrow(/negative/i);
  expect(ingredientCostForRecipe(0.1, 0)).toBe(0);
});

it('🎯 Budget rows and dishCost use the helper end-to-end (and stay safe on bad units)', () => {
  const tomato = { id: 10, name: 'Tomato', cat: 'Diet › Grocery', buyUnit: 'kg', buyQty: 1, baseUnit: 'g', cur: 100 };
  expect(budgetPricePerBaseUnit(tomato)).toBeCloseTo(0.1, 12);
  expect(budgetUnitPriceText(tomato)).toBe('₹0.10 / g');
  expect(basePrice(tomato)).toBeCloseTo(0.1, 12);
  expect(dishCost({ ingr: ['bud:10@15'] }, [tomato])).toEqual({ cost: 1.5, missing: [] });
  expect(formatRecipeCost(dishCost({ ingr: ['bud:10@15'] }, [tomato]).cost)).toBe('₹1.50');

  const withYield = { ...tomato, yieldPercent: 80 };
  expect(budgetUnitPriceText(withYield)).toBe('₹0.125 / g (80% yield)');
  expect(dishCost({ ingr: ['bud:10@100'] }, [withYield])).toEqual({ cost: 12.5, missing: [] });

  // invalid / zero yields never show a ⚠️ message in Budget: they simply use the default (100%)
  for (const y of [0, -10, 'abc', 0 as any]) {
    const badYield = { ...tomato, yieldPercent: y };
    expect(budgetUnitPriceText(badYield)).toBe('₹0.10 / g');
    expect(budgetUnitPriceText(badYield)).not.toContain('Yield');
    expect(budgetUnitPriceText(badYield)).not.toContain('⚠️');
    expect(dishCost({ ingr: ['bud:10@15'] }, [badYield])).toEqual({ cost: 1.5, missing: [] });
  }
  // yield above 100 works too (no "at most 100" restriction)
  expect(budgetUnitPriceText({ ...tomato, yieldPercent: 200 })).toBe('₹0.05 / g (200% yield)');

  const milk = { id: 11, name: 'Milk', cat: 'Diet › Grocery', buyUnit: 'L', buyQty: 1, baseUnit: 'ml', cur: 60 };
  expect(budgetPricePerBaseUnit(milk)).toBeCloseTo(0.06, 12);
  // cur is the price of 1 purchase unit (₹10 per piece); buyQty 12 pieces costs ₹120 total, still ₹10 per pcs
  expect(budgetPricePerBaseUnit({ id: 12, name: 'Eggs', cat: 'Diet', buyUnit: 'piece', buyQty: 12, baseUnit: 'pcs', cur: 10 })).toBe(10);

  // legacy rows with baseQty and no buyUnit keep their price per base unit
  expect(budgetPricePerBaseUnit({ cur: 120, baseQty: 1000, baseUnit: 'g' })).toBeCloseTo(0.12, 12);

  // mismatched purchase and base units: flagged in Budget, listed as missing in dish cost (never NaN)
  const wrong = { ...tomato, name: 'Wrong oil', buyUnit: 'kg', baseUnit: 'ml' };
  expect(budgetUnitPriceText(wrong)).toContain('⚠️');
  expect(budgetUnitPriceText(wrong).toLowerCase()).toContain('mismatch');
  expect(budgetUnitPriceText({ ...tomato, kind: 'Service' })).toBe('');
  expect(budgetUnitPriceText({ ...tomato, payType: 'Free' })).toBe('');
  const res = dishCost({ ingr: ['bud:10@15'] }, [wrong]);
  expect(res.cost).toBe(0);
  expect(res.missing).toEqual(['Wrong oil']);
});

it('🧾 Budget tab asks optional Yield (%), shows derived Price per base unit, and keeps existing fields intact', () => {
  const y = C.bud.f.find((x) => x.n === 'yieldPercent')!;
  const p = C.bud.f.find((x) => x.n === 'pricePerBaseUnit')!;
  expect(y.l).toBe('Yield (%)');
  expect(y.opt).toBe(true);
  expect(y.positive).toBeFalsy(); // blank stays allowed (defaults to 100)
  expect(typeof p.derive).toBe('function');
  expect(p.derive!({ buyUnit: 'kg', buyQty: 1, baseUnit: 'g', cur: 100 }, () => [])).toBe('₹0.10 / g');

  const sec = C.bud.sections!.flatMap(([, ns]) => ns);
  expect(sec).toContain('yieldPercent');
  expect(sec).toContain('pricePerBaseUnit');
  expect(sec.indexOf('yieldPercent')).toBe(sec.indexOf('basePrice') + 1);
  expect(BUD_VAR_OWN).toContain('yieldPercent');
  expect(BUD_VAR_OWN).toContain('pricePerBaseUnit');
  // Purchase price keeps purchase unit value × current price; Base unit price uses unit conversion
  expect(C.bud.f.find((x) => x.n === 'basePrice')!.mul).toBeUndefined();
  expect(typeof C.bud.f.find((x) => x.n === 'basePrice')!.calc).toBe('function');
  expect(C.bud.f.find((x) => x.n === 'buyPrice')!.mul).toEqual(['buyQty', 'cur']);
});

it('🥔 Potato: 1 kg = ₹100, purchase value 2 kg (purchase price ₹200), base unit 100 g → Base unit price ₹10', () => {
  const potato = { id: 20, name: 'Potato', cat: 'Diet › Grocery', cur: 100, buyUnit: 'kg', buyQty: 2, baseUnit: 'g', baseQty: 100 };

  // 🧾 Purchase price = purchase unit value × current price = 2 × 100 = ₹200
  const buyPriceF = C.bud.f.find((x) => x.n === 'buyPrice')!;
  expect(buyPriceF.mul).toEqual(['buyQty', 'cur']);
  expect(potato.buyQty * potato.cur).toBe(200);

  // 📏 Base unit price = price of 100 g = ₹10 (not baseQty × cur = 10,000)
  expect(budgetBaseUnitPrice(potato)).toBe(10);
  const basePriceF = C.bud.f.find((x) => x.n === 'basePrice')!;
  expect(basePriceF.calc!(potato)).toBe(10);

  // ⚖️ price per 1 g is ₹0.10 (not halved to ₹0.05 by dividing cur by buyQty)
  expect(budgetPricePerBaseUnit(potato)).toBeCloseTo(0.1, 12);
  expect(budgetUnitPriceText(potato)).toBe('₹0.10 / g');

  // recipe costing matches: 100 g of potato costs ₹10, 250 g costs ₹25
  expect(basePrice(potato)).toBeCloseTo(0.1, 12);
  expect(dishCost({ ingr: ['bud:20@100'] }, [potato])).toEqual({ cost: 10, missing: [] });
  expect(dishCost({ ingr: ['bud:20@250'] }, [potato])).toEqual({ cost: 25, missing: [] });

  // total 2 kg purchase = twenty 100 g base units × ₹10 = ₹200
  expect((2 * 1000) / 100 * budgetBaseUnitPrice(potato)!).toBe(200);

  // changing purchase quantity (buyQty 5 kg → ₹500 purchase price) does not change the 100 g base unit price
  expect(budgetBaseUnitPrice({ ...potato, buyQty: 5 })).toBe(10);
  expect(budgetUnitPriceText({ ...potato, buyQty: 5 })).toBe('₹0.10 / g');

  // yield still applies consistently on both per-g and per-100 g rates, with no ⚠️
  const peeled = { ...potato, yieldPercent: 80 };
  expect(budgetPricePerBaseUnit(peeled)).toBeCloseTo(0.125, 12);
  expect(budgetBaseUnitPrice(peeled)).toBe(12.5);
  expect(budgetUnitPriceText(peeled)).toBe('₹0.125 / g (80% yield)');

  // custom container purchase unit ('pack') falls back to baseQty without breaking
  expect(budgetBaseUnitPrice({ cur: 1.65, baseQty: 1, baseUnit: 'spoon', buyQty: 100, buyUnit: 'pack' })).toBe(1.65);
  expect(budgetBaseUnitPrice({ ...potato, kind: 'Service' })).toBeNull();
  expect(budgetBaseUnitPrice({ ...potato, payType: 'Free' })).toBeNull();
});

it('🖼️ Budget gallery card shows the converted price per base unit', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-bud', 'gallery');
  const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Tomato', share: 'Personal', cat: 'Diet › Grocery', cur: 100, buyUnit: 'kg', buyQty: 1, baseUnit: 'g' }] };
  const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
  vi.doMock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
  vi.resetModules();
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  const dt = [...el.querySelectorAll('dt')].find((d) => /Price per base unit/.test(d.textContent || ''));
  expect(dt?.parentElement?.textContent).toContain('₹0.10 / g');
  await act(async () => { root.unmount(); });
  el.remove();
  vi.doUnmock('@/lib/store');
});
