/* Dishes (Diet › Dishes): the one list behind the Food logger and the Meal planner. A name typed in either joins it. */
const key = (s: any) => String(s ?? '').trim().toLowerCase();
/** Words for not eating, which belong in a plan but aren't dishes. */
export const notADish = (name: any) => /^(fast|fasting|vrat|upvas|upwas|skip|skipped|no meal|nothing|none|-+)$/i.test(String(name ?? '').trim());
/** A budget item that can be an ingredient: one in a diet or food category, still in use. */
export const isFoodBudget = (b: any) => !b.arch && /diet|food|grocer|ingredient|kitchen|cogs/i.test(String(b.cat || ''));
/** The dishes of a logged meal (one saved before it could hold several is a single name). */
export const foodsOf = (m: any): string[] => ([] as any[]).concat(m?.food ?? []).map((x) => String(x).trim()).filter(Boolean);
/** A meal plan box holds one dish a line. */
export const planLines = (text: any) => String(text ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
export const planDishes = (plan: any): string[] => Object.values(plan || {}).flatMap((day: any) => Object.values(day || {}).flatMap(planLines));
/** The names not yet in the list, each once, as first typed. */
export function newDishes(names: any[], dishes: any[]): string[] {
  const seen = new Set(dishes.map((d) => key(d.name))), out: string[] = [];
  names.forEach((n) => { const k = key(n); if (k && !notADish(n) && !seen.has(k)) { seen.add(k); out.push(String(n).trim()); } });
  return out;
}
/** The plan with a renamed dish changed in every box. */
export const renameInPlan = (plan: any, from: string, to: string) => Object.fromEntries(Object.entries(plan || {}).map(([d, day]: [string, any]) => [d, Object.fromEntries(Object.entries(day || {}).map(([s, text]) => [s, planLines(text).map((l) => (key(l) === key(from) ? to : l)).join('\n')]))]));
/** The first list of dishes, from what's already been logged and planned. */
export const seedDishes = (raw: any, now: number) => newDishes([...(Array.isArray(raw.meal) ? raw.meal.flatMap(foodsOf) : []), ...planDishes(raw.mealPlan)], []).map((name, i) => {
  const had = (raw.meal || []).find((m: any) => foodsOf(m).length === 1 && key(foodsOf(m)[0]) === key(name));
  return { id: now + i, name, created: new Date(now).toISOString(), ...Object.fromEntries(['cal', 'carb', 'pro', 'fib', 'fat'].filter((n) => had?.[n]).map((n) => [n, had[n]])) };
});
