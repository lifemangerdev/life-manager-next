/* ⚖️ Ingredient unit-price costing: convert a purchase pack (1 kg, 2 L, 12 pcs…) into base units (g, ml, pcs),
 * work out a high-precision price per base unit (with optional yield %), and cost a recipe's base-unit amount.
 * Nothing here rounds intermediate unit costs; only formatRecipeCost rounds, to 2 decimals, at display time. */
import { budPrice } from './budprice';
import { budgetPayType } from './budgetEmi';
import { moneyFine } from './util';

export type UnitCategory = 'weight' | 'volume' | 'count';

// how many of the family's base unit (g, ml, piece) one of this unit holds
const UNIT_DEFS: Record<string, { category: UnitCategory; toBase: number }> = {
  kg: { category: 'weight', toBase: 1000 },
  kgs: { category: 'weight', toBase: 1000 },
  kilogram: { category: 'weight', toBase: 1000 },
  kilograms: { category: 'weight', toBase: 1000 },
  g: { category: 'weight', toBase: 1 },
  gm: { category: 'weight', toBase: 1 },
  gms: { category: 'weight', toBase: 1 },
  gram: { category: 'weight', toBase: 1 },
  grams: { category: 'weight', toBase: 1 },
  l: { category: 'volume', toBase: 1000 },
  lt: { category: 'volume', toBase: 1000 },
  ltr: { category: 'volume', toBase: 1000 },
  litre: { category: 'volume', toBase: 1000 },
  litres: { category: 'volume', toBase: 1000 },
  liter: { category: 'volume', toBase: 1000 },
  liters: { category: 'volume', toBase: 1000 },
  ml: { category: 'volume', toBase: 1 },
  millilitre: { category: 'volume', toBase: 1 },
  millilitres: { category: 'volume', toBase: 1 },
  milliliter: { category: 'volume', toBase: 1 },
  milliliters: { category: 'volume', toBase: 1 },
  pc: { category: 'count', toBase: 1 },
  pcs: { category: 'count', toBase: 1 },
  piece: { category: 'count', toBase: 1 },
  pieces: { category: 'count', toBase: 1 },
};

const normUnit = (u: unknown) => String(u ?? '').trim().toLowerCase().replace(/\.$/, '');

/** The measurement family of a unit ('weight', 'volume', 'count'), or null for custom units like 'pack'. Case-insensitive ('L', 'mL', 'KG' all work). */
export const unitCategory = (unit: unknown): UnitCategory | null => UNIT_DEFS[normUnit(unit)]?.category ?? null;

/** How many base units are in 1 purchase unit: kg → g = 1000, L/litre → ml/mL = 1000, pcs/piece = 1 (and reverse, e.g. g → kg = 0.001).
 * Same custom unit (e.g. pack → pack) is 1. Throws on blank units, mismatched categories (kg → ml), or incompatible unknown units (pack → g). */
export function conversionFactor(purchaseUnit: unknown, baseUnit: unknown): number {
  const p = normUnit(purchaseUnit), b = normUnit(baseUnit);
  if (!p || !b) throw new Error('Purchase unit and base unit are both required.');
  const pd = UNIT_DEFS[p], bd = UNIT_DEFS[b];
  if (pd && bd) {
    if (pd.category !== bd.category) {
      throw new Error(`Unit mismatch: cannot convert ${String(purchaseUnit).trim()} (${pd.category}) to ${String(baseUnit).trim()} (${bd.category}).`);
    }
    return pd.toBase / bd.toBase;
  }
  if (p === b) return 1;
  throw new Error(`Unit mismatch: cannot convert ${String(purchaseUnit).trim()} to ${String(baseUnit).trim()}.`);
}

export type PricePerBaseUnitInput = {
  purchasePrice: number; // price paid for the purchase quantity (Rs. 100 for 1 kg tomato)
  purchaseQty: number; // quantity in purchaseUnit (1)
  purchaseUnit: string; // unit of purchaseQty ('kg', 'L', 'litre', 'pcs'…)
  baseUnit: string; // base unit the recipe is measured in ('g', 'mL', 'pcs'…)
  yieldPercent?: number | null; // edible/usable % after trimming or peeling (default 100)
};

/** High-precision price of 1 usable base unit (never rounded):
 * usableQty = purchaseQty × conversionFactor × (yieldPercent / 100), then pricePerBaseUnit = purchasePrice ÷ usableQty.
 * Equivalent to purchasePrice / (purchaseQty * conversionFactor) when yieldPercent is 100.
 * Throws on negative price, zero/negative purchaseQty, non-positive yield (division by zero), or mismatched/missing units.
 * Values above 100 are allowed (e.g. rice/pasta gaining weight when cooked). */
export function pricePerBaseUnit({ purchasePrice, purchaseQty, purchaseUnit, baseUnit, yieldPercent }: PricePerBaseUnitInput): number {
  const price = Number(purchasePrice);
  if (!Number.isFinite(price)) throw new Error('Purchase price must be a valid number.');
  if (price < 0) throw new Error('Purchase price cannot be negative.');
  const qty = Number(purchaseQty);
  if (!Number.isFinite(qty)) throw new Error('Purchase quantity must be a valid number.');
  if (qty === 0) throw new Error('Purchase quantity must not be zero (division by zero).');
  if (qty < 0) throw new Error('Purchase quantity cannot be negative.');
  const y = yieldPercent === undefined || yieldPercent === null || (yieldPercent as unknown) === '' ? 100 : Number(yieldPercent);
  if (!Number.isFinite(y) || y <= 0) throw new Error('Yield percent must be more than 0.');
  const factor = conversionFactor(purchaseUnit, baseUnit);
  const usableBaseQty = qty * factor * (y / 100);
  return price / usableBaseQty;
}

/** Cost of recipeQtyInBaseUnit at the given (unrounded) pricePerBaseUnit — returns full precision; format only at display time. */
export function ingredientCostForRecipe(unitPrice: number, recipeQtyInBaseUnit: number): number {
  const p = Number(unitPrice);
  if (!Number.isFinite(p) || p < 0) throw new Error('Price per base unit must be zero or more (never negative).');
  const q = Number(recipeQtyInBaseUnit);
  if (!Number.isFinite(q) || q < 0) throw new Error('Recipe quantity in base units must be zero or more (never negative).');
  return p * q;
}

/** The only place a recipe / dish cost is rounded: 2 decimals in the app's currency (e.g. ₹1.50). */
export const formatRecipeCost = (cost: number): string => moneyFine(cost, 2);

/** High-precision unit price for display (up to 6 decimals, e.g. ₹0.10 / ₹0.033333 per g) — never rounds to 2 decimals. */
export const formatUnitPrice = (pricePerBaseUnitValue: number): string => moneyFine(pricePerBaseUnitValue, 6);

/** A Budget row's yield % for display and costing: blank, zero, negative or non-numeric entries simply fall back to 100 (never an error). */
const budgetYield = (raw: any): number => {
  const y = raw === undefined || raw === null || String(raw).trim() === '' ? 100 : Number(raw);
  return Number.isFinite(y) && y > 0 ? y : 100;
};

/** A Budget row's price per 1 single baseUnit (e.g. per 1 g), unrounded and after yield.
 * Current price (`cur` / budPrice) is the price of ONE purchase unit (`buyUnit`): e.g. 1 kg costs ₹100 (`cur` = 100, `buyUnit` = 'kg') and
 * purchase unit value `buyQty` = 2 (2 kg) gives a Purchase price (`buyPrice = buyQty × cur`) of ₹200 for 2 kg, and ₹0.10 per g here
 * (purchase price ₹200 for 2 kg = 2000 g → ₹0.10/g — `cur` is NOT divided by `buyQty` a second time).
 * Without a convertible standard `buyUnit` (no `buyUnit`, or a custom container like 'pack'), falls back to `baseQty` of `baseUnit`
 * costing `budPrice` (legacy rows like cur 120 for 1000 g still give ₹0.12/g). Throws on invalid values or standard unit mismatch. */
export function budgetPricePerBaseUnit(b: any): number {
  const baseUnit = String(b?.baseUnit ?? '').trim();
  if (!baseUnit) throw new Error('Set a base unit to work out price per base unit.');
  const buyUnit = String(b?.buyUnit ?? '').trim();
  const hasBuyQty = b?.buyQty !== undefined && b?.buyQty !== null && b?.buyQty !== '';
  if (buyUnit) {
    try {
      conversionFactor(buyUnit, baseUnit); // check compatibility before pricing
      const purchaseQty = hasBuyQty ? Number(b.buyQty) : 1;
      return pricePerBaseUnit({ purchasePrice: budPrice(b) * purchaseQty, purchaseQty, purchaseUnit: buyUnit, baseUnit, yieldPercent: budgetYield(b?.yieldPercent) });
    } catch (e) {
      // genuine standard-unit problems (kg → ml mismatch, zero/negative buyQty, bad numbers) stay errors; a custom pack label falls back to baseQty
      if (unitCategory(buyUnit)) throw e;
    }
  }
  let purchaseQty: number;
  if (Number(b?.baseQty) > 0) {
    purchaseQty = Number(b.baseQty);
  } else if (unitCategory(baseUnit) === 'count') {
    purchaseQty = 1;
  } else {
    throw new Error('Set purchase unit value or base unit value to work out price per base unit.');
  }
  return pricePerBaseUnit({ purchasePrice: budPrice(b), purchaseQty, purchaseUnit: baseUnit, baseUnit, yieldPercent: budgetYield(b?.yieldPercent) });
}

/** Price of ONE base unit as sized on the item (`baseQty` of `baseUnit` — e.g. `baseQty` 100 of `g` = 100 g → ₹10 when 1 kg costs ₹100),
 * at the same yield-adjusted per-base-unit rate used for recipe costing, rounded to 2 decimals for a money field.
 * Returns null when it can't be worked out (service/free, no price set, no base unit, no positive base unit value, or mismatched units). */
export function budgetBaseUnitPrice(b: any): number | null {
  if (!b || b.kind === 'Service' || budgetPayType(b) === 'Free') return null;
  if (!String(b.baseUnit ?? '').trim() || !(Number(b.baseQty) > 0) || !(budPrice(b) > 0)) return null;
  try {
    const v = Number(b.baseQty) * budgetPricePerBaseUnit(b);
    return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
  } catch {
    return null;
  }
}

/** Ready-to-show Budget unit price ("₹0.10 / g", with yield note when yield ≠ 100%), a ⚠️ hint for mismatched units on convertible pairs, or '' when not applicable. Never warns about yield. */
export function budgetUnitPriceText(b: any): string {
  if (!b || b.kind === 'Service' || budgetPayType(b) === 'Free' || !b.baseUnit) return '';
  if (!(budPrice(b) > 0)) return '';
  try {
    const per = budgetPricePerBaseUnit(b);
    const y = budgetYield(b.yieldPercent);
    const yieldNote = y !== 100 ? ` (${y}% yield)` : '';
    return `${formatUnitPrice(per)} / ${String(b.baseUnit).trim()}${yieldNote}`;
  } catch (e) {
    const buyUnit = String(b.buyUnit ?? '').trim();
    // flag genuine unit mismatches (kg vs ml, L vs g) and bad numbers on convertible pairs; stay quiet on container units like "pack"
    if (buyUnit && (unitCategory(buyUnit) || normUnit(buyUnit) === normUnit(b.baseUnit))) return `⚠️ ${(e as Error).message}`;
    return '';
  }
}
