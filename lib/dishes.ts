/* Dishes (Diet › Dishes): the one list behind the Food logger and the Meal planner. A name typed in either joins it. */
import { budPrice } from './budprice';
import { budgetPricePerBaseUnit, ingredientCostForRecipe } from './baseUnitPrice';
const key = (s: any) => String(s ?? '').trim().toLowerCase();
/** Words for not eating, which belong in a plan but aren't dishes. */
export const notADish = (name: any) => /^(fast|fasting|vrat|upvas|upwas|skip|skipped|no meal|nothing|none|-+)$/i.test(String(name ?? '').trim());
/** Whether a budget item is marked as a food ingredient via its 🏷️ Tags or 🛍️ Product category (tolerates "food ingrediant"). */
export const hasFoodIngredientMark = (b: any) => ([] as string[]).concat(b?.tags || [], b?.pcatg || []).some((x: string) => /food\s*ingred/i.test(String(x)));
/** A budget item that can be an ingredient: one in a diet or food category, or marked as a food ingredient in tags or product category, still in use. */
export const isFoodBudget = (b: any) => !b.arch && (/diet|food|grocer|ingredient|kitchen|cogs/i.test(String(b.cat || '')) || hasFoodIngredientMark(b));
/** The dishes of a logged meal (one saved before it could hold several is a single name). */
export const foodsOf = (m: any): string[] => ([] as any[]).concat(m?.food ?? []).map((x) => String(x).trim()).filter(Boolean);
/** A meal plan box holds one saved dish per entry; AND / OR lines join entries. */
const planParts = (text: any) => {
  const dishes: string[] = [], joins: ('AND' | 'OR')[] = [];
  let next: 'AND' | 'OR' = 'AND';
  String(text ?? '').split('\n').map((x) => x.trim()).filter(Boolean).forEach((line) => {
    if (/^and$/i.test(line)) { next = 'AND'; return; }
    if (/^or$/i.test(line)) { next = 'OR'; return; }
    if (dishes.length) joins.push(next);
    dishes.push(line);
    next = 'AND';
  });
  return { dishes, joins };
};
export const planLines = (text: any) => planParts(text).dishes;
export const planJoins = (text: any) => planParts(text).joins;
export const planText = (dishes: string[], joins: string[] = []) => dishes.map((name, i) => i ? `${joins[i - 1] || 'AND'}\n${name}` : name).join('\n');
export const planSummary = (text: any) => {
  const { dishes, joins } = planParts(text);
  return dishes.map((name, i) => i ? `${(joins[i - 1] || 'AND').toLowerCase()} ${name}` : name).join(' ');
};
export const planDishes = (plan: any): string[] => Object.values(plan || {}).flatMap((day: any) => Object.values(day || {}).flatMap(planLines));
/** The names not yet in the list, each once, as first typed. */
export function newDishes(names: any[], dishes: any[]): string[] {
  const seen = new Set(dishes.map((d) => key(d.name))), out: string[] = [];
  names.forEach((n) => { const k = key(n); if (k && !notADish(n) && !seen.has(k)) { seen.add(k); out.push(String(n).trim()); } });
  return out;
}
/** The plan with a renamed dish changed in every box. */
export const renameInPlan = (plan: any, from: string, to: string) => Object.fromEntries(Object.entries(plan || {}).map(([d, day]: [string, any]) => [d, Object.fromEntries(Object.entries(day || {}).map(([s, text]) => {
  const { dishes, joins } = planParts(text);
  return [s, planText(dishes.map((l) => (key(l) === key(from) ? to : l)), joins)];
}))]));
/** The first list of dishes, from what's already been logged and planned. */
export const seedDishes = (raw: any, now: number) => newDishes([...(Array.isArray(raw.meal) ? raw.meal.flatMap(foodsOf) : []), ...planDishes(raw.mealPlan)], []).map((name, i) => {
  const had = (raw.meal || []).find((m: any) => foodsOf(m).length === 1 && key(foodsOf(m)[0]) === key(name));
  return { id: now + i, name, created: new Date(now).toISOString(), ...Object.fromEntries(['cal', 'carb', 'pro', 'fib', 'fat'].filter((n) => had?.[n]).map((n) => [n, had[n]])) };
});

/** A budget item's price for one of its base units (e.g. ₹ per g): price converted from purchase unit to base unit (kg → g, L → ml, pcs) with optional yield %; null when unpriced or units don't match. */
export function basePrice(b: any): number | null {
  if (!(budPrice(b) > 0) || !b?.baseUnit) return null;
  try {
    return budgetPricePerBaseUnit(b);
  } catch {
    return null;
  }
}
/** What a dish costs to make from its ingredients' amounts and their budget prices; `missing`: ingredients that can't be counted yet. */
export function dishCost(dish: any, buds: any[]) {
  let cost = 0;
  const missing: string[] = [];
  ([].concat(dish?.ingr || []) as string[]).forEach((stored) => {
    const [key, amt] = String(stored).split('@');
    const [k, id] = key.split(':');
    const b = k === 'bud' ? buds.find((x: any) => String(x.id) === id) : null;
    if (!b) return;
    const per = basePrice(b);
    if (per === null || !(+amt > 0)) missing.push(String(b.name || 'An ingredient'));
    else cost += ingredientCostForRecipe(per, +amt);
  });
  return { cost: Math.round(cost * 100) / 100, missing };
}
/** 🔢 How many of a dish a logged meal had (its × in the Food logger; 1 when not set). */
export const mealQty = (m: any, name: string): number => {
  let q: any = {};
  try { q = typeof m?.fqty === 'string' ? JSON.parse(m.fqty || '{}') : m?.fqty || {}; } catch { q = {}; }
  const hit = Object.entries(q).find(([n]) => key(n) === key(name));
  const v = hit ? +(hit[1] as any) : 1;
  return v > 0 ? v : 1;
};
/** A logged meal's cost: its dishes' costs added up (dishes not in the list count as nothing). */
export const mealCost = (m: any, dishes: any[], buds: any[]) => {
  const parts = foodsOf(m).map((n) => [n, dishes.find((d) => key(d.name) === key(n))] as const).filter(([, d]) => d).map(([n, d]) => ({ ...dishCost(d, buds), q: mealQty(m, n) }));
  return { cost: Math.round(parts.reduce((a, p) => a + p.cost * p.q, 0) * 100) / 100, missing: parts.flatMap((p) => p.missing) };
};

/** 🥗 A dish's macros from its ingredients: each food item's nutrition (per so many base units) × the amount used. Null when none is known. */
export function dishMacros(dish: any, buds: any[]): { cal: number; pro: number; carb: number; fat: number; fib: number } | null {
  const out = { cal: 0, pro: 0, carb: 0, fat: 0, fib: 0 };
  let known = false;
  ([].concat(dish?.ingr || []) as string[]).forEach((stored) => {
    const [key, amt] = String(stored).split('@');
    const [k, id] = key.split(':');
    const b = k === 'bud' ? buds.find((x: any) => String(x.id) === id) : null;
    if (!b || !(+b.nPer > 0) || !(+amt > 0)) return;
    const f = +amt / +b.nPer;
    ([['cal', 'nCal'], ['pro', 'nPro'], ['carb', 'nCarb'], ['fat', 'nFat'], ['fib', 'nFib']] as const).forEach(([to, from]) => {
      if (+b[from] > 0) { out[to] += +b[from] * f; known = true; }
    });
  });
  if (!known) return null;
  (Object.keys(out) as (keyof typeof out)[]).forEach((x) => { out[x] = Math.round(out[x] * 10) / 10; });
  return out;
}

const PLAN_MACROS = [
  ['cal', 'Calories', 'kcal'], ['pro', 'Protein', 'g'], ['carb', 'Carbs', 'g'],
  ['fat', 'Fat', 'g'], ['fib', 'Fiber', 'g'],
] as const;

/** Add AND groups, treating consecutive OR dishes as alternatives. */
export function planSlotMacros(dishes: any[], joins: string[], buds: any[]) {
  const groups: { saved: any; calculated: ReturnType<typeof dishMacros> }[][] = [];
  dishes.forEach((saved, index) => {
    if (index === 0 || joins[index - 1] !== 'OR') groups.push([]);
    groups[groups.length - 1].push({ saved, calculated: saved ? dishMacros(saved, buds) : null });
  });
  return PLAN_MACROS.map(([key, label, unit]) => {
    let min = 0, max = 0;
    for (const group of groups) {
      const alternatives = group.map(({ saved, calculated }) => {
        const value = saved?.[key];
        if (value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0) return Number(value);
        const fromIngredients = calculated?.[key];
        return fromIngredients && fromIngredients > 0 ? fromIngredients : NaN;
      });
      if (!alternatives.every(Number.isFinite)) return { key, label, unit, min: null, max: null };
      min += Math.min(...alternatives);
      max += Math.max(...alternatives);
    }
    return { key, label, unit, min, max };
  });
}

/** 🧺 A dish that's an ingredient also (e.g. homemade paneer): its ingredient in the Ingredient list (a budget item under
 * Diet › Grocery) counts per 1 serving, so the dish's macros carry over as they are. */
export const DISH_INGR_CAT = 'Diet › Grocery';
const DISH_TO_INGR = [['cal', 'nCal'], ['pro', 'nPro'], ['carb', 'nCarb'], ['fat', 'nFat'], ['fib', 'nFib']] as const;
/** Whether an ingredient counts per 1 serving, so a dish's macros fit it as they are. */
export const perServing = (b: any) => String(b?.baseUnit ?? '').trim().toLowerCase() === 'serving' && +b?.nPer === 1;
/** What a dish's ingredient takes from it: its name, and its macros when the ingredient counts per serving (an empty or 0 figure stays empty). */
export const ingrFromDish = (d: any, b?: any) => ({
  name: d.name,
  ...(!b || perServing(b) ? { baseUnit: 'serving', nPer: 1, ...Object.fromEntries(DISH_TO_INGR.map(([from, to]) => [to, +d[from] > 0 ? +d[from] : ''])) } : {}),
});
/** A new ingredient made from a dish. */
export const newIngrFromDish = (d: any, id: number, now: string) => ({
  id, ...ingrFromDish(d), cat: DISH_INGR_CAT, share: 'Personal', kind: 'Goods', nw: 'Need', rec: 'One-time', qty: '1', fromDish: d.id, created: now,
});
