/* ---------- Finance categories ----------
 * One list shared by Expenses, Budgets, Vendors and Shopping.
 * It lives in the store under `fcat` (editable in Finance › Categories); these are the starting values.
 */

export type FinCat = { id: number; name: string; icon?: string; subs: string[] };

export const FIN_CATS_KEY = 'fcat';

const DEFAULT_FIN_CATS: [string, string, string[]][] = [
  ['Clothing & Accessories', '👕', []],
  ['Diet', '🍽️', ['Grocery', 'Dine out', 'Food delivery']],
  ['Social media', '📱', []],
  ['Transportation', '🚗', ['Fuel', 'Repair', 'Car', '2-Wheeler', 'Cab/Auto', 'Metro', 'Other']],
  ['Travelling', '✈️', []],
  ['Housing', '🏠', []],
  ['Physical Fitness', '🏋️', ['Gym', 'Fitness Equipment']],
  ['Insurance', '🛡️', []],
  ['Entertainment', '🎬', []],
  ['Education', '📚', []],
  ['Grooming', '💇', []],
  ['Business', '💼', []],
  ['Miscellaneous', '📦', []],
  ['Health', '🩺', ['Medicine', 'Health checkup']],
  ['Gifts & Donations', '🎁', []],
  ['Family & Dependents', '👨‍👩‍👧', []],
  ['Utility', '💡', ['Electricity', 'Water', 'Gas', 'Mobile recharge', 'Wifi']],
];

export const seedFinCats = (): FinCat[] => DEFAULT_FIN_CATS.map(([name, icon, subs], i) => ({ id: i + 1, name, icon, subs }));

/** Lists saved before categories had icons: the built-in categories get their default icon (an icon cleared by the user stays cleared). */
export const withCatIcons = (cats: FinCat[]) =>
  cats.map((c) => (c.icon !== undefined ? c : { ...c, icon: DEFAULT_FIN_CATS.find(([n]) => n === c.name)?.[1] || '' }));

export const SUB_SEP = ' › ';

/** "Diet › Grocery" → "Diet". A budget for a main category also counts spend in its sub-categories. */
export const topCat = (c: string) => String(c || '').split(SUB_SEP)[0];

/**
 * Options for every category dropdown (expenses, budgets, vendors, shopping): plain names, or groups whose values are
 * "Category › Sub". `self` makes the main category itself pickable inside its group.
 */
export const catOptions = (cats: FinCat[]) => cats.map((c) => ((c.subs || []).length ? { g: c.name, o: c.subs, self: true } : c.name));

/** The icon of a category value's main category ("Diet › Grocery" uses Diet's), or ''. */
export const catIcon = (cats: FinCat[], value: string) => cats.find((c) => c.name === topCat(value))?.icon || '';

/** A category value with its icon in front, for display. */
export const catLabel = (cats: FinCat[], value: string) => {
  const ic = catIcon(cats, value);
  return ic && value ? `${ic} ${value}` : value;
};

/** Whether a budget/vendor category covers an expense category: same value, or the expense is a sub-category of it. */
export const catCovers = (outer: string, inner: string) => outer === inner || topCat(inner) === outer;

/** Rewrite a stored category value after a top-level category is renamed. */
export const renameCat = (value: string, from: string, to: string) =>
  value === from ? to : String(value || '').startsWith(from + SUB_SEP) ? to + value.slice(from.length) : value;

/* ---------- Productivity categories ----------
 * One list shared by Todo, Habits, Schedule and Time Tracker, editable in Settings (stored under `pcat`).
 */

export const PROD_CATS_KEY = 'pcat';

const DEFAULT_PROD_CATS: [string, string][] = [
  ['Work', '💼'],
  ['Physical Fitness', '🏋️'],
  ['Diet', '🥗'],
  ['Spirituality', '🧘'],
  ['Sleep', '😴'],
  ['Study', '📚'],
  ['Personal', '🌱'],
  ['Family', '👨‍👩‍👧'],
  ['Chores', '🧹'],
  ['Hobby', '🎨'],
  ['Other', '📦'],
];

export const seedProdCats = () => DEFAULT_PROD_CATS.map(([name, icon], i) => ({ id: i + 1, name, icon }));

export const prodCatNames = (cats: { name: string }[]) => cats.map((c) => c.name);

export const withProdIcons = (cats: { name: string; icon?: string }[]) =>
  cats.map((c) => (c.icon !== undefined ? c : { ...c, icon: DEFAULT_PROD_CATS.find(([name]) => name === c.name)?.[1] || '' }));

export const prodIcon = (cats: { name: string; icon?: string }[], value: string) =>
  cats.find((c) => c.name === value)?.icon || '';

export const prodLabel = (cats: { name: string; icon?: string }[], value: string) => {
  const icon = prodIcon(cats, value);
  return icon && value ? `${icon} ${value}` : value;
};
