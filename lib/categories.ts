/* ---------- Finance categories ----------
 * One list shared by Expenses, Budgets, Vendors and Shopping.
 * It lives in the store under `fcat` (editable in Finance › Categories); these are the starting values.
 */

/** subIc: a sub-category's own icon, by its name (else it shows its main category's) */
export type FinCat = { id: number; name: string; icon?: string; subs: string[]; subIc?: Record<string, string>; photo?: any };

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

/** A category name as compared for duplicates: "Diet", " diet " and "DIET" are the same name. */
export const nameKey = (v: any) => String(v ?? '').trim().toLowerCase();

/** Categories with a name used before (lists saved before names had to be unique) are left out of dropdowns. */
export const uniqByName = <T extends { name?: any }>(cats: T[]) => {
  const seen = new Set<string>();
  return cats.filter((c) => { const n = nameKey(c.name); if (!n || seen.has(n)) return false; seen.add(n); return true; });
};

/** "Diet › Grocery" → "Diet". A budget for a main category also counts spend in its sub-categories. */
export const topCat = (c: string) => String(c || '').split(SUB_SEP)[0];

/**
 * Options for every category dropdown (expenses, budgets, vendors, shopping): plain names, or groups whose values are
 * "Category › Sub". `self` makes the main category itself pickable inside its group.
 */
export const catOptions = (cats: FinCat[]) => uniqByName(cats).map((c) => ((c.subs || []).length ? { g: c.name, o: c.subs, self: true } : c.name));

/** A category value's icon: a sub-category's own ("Diet › Grocery" → 🛒), else its main category's, or ''. */
export const catIcon = (cats: FinCat[], value: string) => {
  const c = cats.find((x) => x.name === topCat(value));
  const sub = String(value || '').split(SUB_SEP)[1]?.trim();
  return (sub && c?.subIc?.[sub]) || c?.icon || '';
};

/** A category value with its icon in front, for display. */
export const catLabel = (cats: FinCat[], value: string) => {
  const ic = catIcon(cats, topCat(value));
  if (!value) return value;
  const separator = String(value).indexOf(SUB_SEP);
  if (separator < 0) return ic ? `${ic} ${value}` : value;
  const parent = String(value).slice(0, separator).trim();
  const sub = String(value).slice(separator + SUB_SEP.length).trim();
  const subIc = cats.find((c) => c.name === parent)?.subIc?.[sub];
  return `${subIc ? `${subIc} ` : ''}${sub} (${ic ? `${ic} ${parent}` : parent})`;
};

/** Resolve an expense/category value from either full "Main › Sub" form or an older plain sub-category name. */
export const expenseCatValue = (cats: FinCat[], value: any): string => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const normalized = raw.replace(/\s*[›>]\s*/g, SUB_SEP).replace(/\s+/g, ' ').trim();
  const exact = cats.find((c) => c.name === normalized || (c.subs || []).some((s) => `${c.name}${SUB_SEP}${s}` === normalized));
  if (exact) return normalized.includes(SUB_SEP) ? normalized : normalized;

  const match = cats.flatMap((c) => (c.subs || []).filter((s) => nameKey(s) === nameKey(raw)).map((s) => `${c.name}${SUB_SEP}${s}`));
  return match[0] || normalized;
};

/** Whether a budget/vendor category covers an expense category: same value, or the expense is a sub-category of it. */
export const catCovers = (outer: string, inner: string) => outer === inner || topCat(inner) === outer;

/** Rewrite a stored category value after a top-level category is renamed. */
export const renameCat = (value: string, from: string, to: string) =>
  value === from ? to : String(value || '').startsWith(from + SUB_SEP) ? to + value.slice(from.length) : value;

/* ---------- Life areas (formerly "productivity categories") ----------
 * One list shared by Todo, Habits, Schedule and Time Tracker, editable in Lists › Life Areas (stored under `pcat`).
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

// in the order they were dragged into on Lists › Life Areas (`ord`), else as added
export const prodCatNames = (cats: { name: string; ord?: number | null }[]) =>
  uniqByName(cats).map((c, i) => [c, i] as const).sort(([a, i], [b, j]) => (a.ord ?? 1e9) - (b.ord ?? 1e9) || i - j).map(([c]) => c.name);

export const withProdIcons = (cats: { name: string; icon?: string }[]) =>
  cats.map((c) => (c.icon !== undefined ? c : { ...c, icon: DEFAULT_PROD_CATS.find(([name]) => name === c.name)?.[1] || '' }));

export const prodIcon = (cats: { name: string; icon?: string }[], value: string) =>
  cats.find((c) => c.name === value)?.icon || '';

export const prodLabel = (cats: { name: string; icon?: string }[], value: string) => {
  const icon = prodIcon(cats, value);
  return icon && value ? `${icon} ${value}` : value;
};

/* ---------- Categories in both lists (e.g. Work, Physical Fitness, Spirituality, Entertainment) ----------
 * A name in both the productivity and the finance list is one category: editing it on either side (its name or icon)
 * changes its twin too, and everything filed under either is renamed with it.
 */
type List = (k: string) => any[];
type SetKey = (k: string, v: any) => void;
// twins are matched loosely: "Relationship" = "Relationships", "Grooming" = "💇 grooming", "Gifts & Donations" = "Gifts and donations"
const norm = (v: any) => String(v || '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map((w) => (w.length > 3 ? w.replace(/(ies|es|s)$/, (m) => (m === 'ies' ? 'y' : '')) : w)).join(' ');
const same = (a: any, b: any) => !!norm(a) && norm(a) === norm(b);
/** A list / setKey pair that reads back its own writes, so several renames of one list (e.g. a budget's category and
 * its life area) build on each other instead of the last one undoing the others. */
export function catTxn(list: List, setKey: SetKey): { list: List; setKey: SetKey } {
  const cur: Record<string, any> = {};
  return { list: (k) => cur[k] ?? list(k), setKey: (k, v) => { cur[k] = v; setKey(k, v); } };
}

/** Rename a productivity category in everything filed under it (tasks, habits, schedules, time, quotes, budgets' life area). */
export function renameProdUses(list: List, setKey: SetKey, from: string, to: string, run?: any) {
  const fix = (k: string, field = 'cat') => setKey(k, list(k).map((r: any) => (r[field] === from ? { ...r, [field]: to } : r)));
  ['todo', 'hab', 'sch', 'schi', 'tt', 'qt'].forEach((k) => fix(k));
  fix('bud', 'area');
  if (run?.cat === from) setKey('ttRun', { ...run, cat: to });
}

/** Rename a finance category in everything filed under it (expenses, budgets, vendors, shopping). */
export function renameFinUses(list: List, setKey: SetKey, from: string, to: string) {
  const fix = (k: string, field: string) => setKey(k, list(k).map((r: any) => (r[field] ? { ...r, [field]: renameCat(r[field], from, to) } : r)));
  fix('exp', 'cat'); fix('bud', 'cat'); fix('bud', 'catWork'); fix('ven', 'vcat'); fix('shop', 'cat');
}

/** After a category was edited in one list (`side`), give its twin in the other list the same name and icon. */
export function syncTwin(list: List, setKey: SetKey, side: 'prod' | 'fin', before: any, after: any, run?: any) {
  const otherKey = side === 'prod' ? FIN_CATS_KEY : PROD_CATS_KEY;
  const twin = list(otherKey).find((c: any) => same(c.name, before.name));
  if (!twin || (twin.name === after.name && (twin.icon || '') === (after.icon || '') && (twin.color || '') === (after.color || ''))) return;
  setKey(otherKey, list(otherKey).map((c: any) => (c === twin ? { ...c, name: after.name, icon: after.icon ?? c.icon, color: after.color ?? c.color } : c)));
  if (twin.name !== after.name) {
    if (side === 'prod') renameFinUses(list, setKey, twin.name, after.name);
    else renameProdUses(list, setKey, twin.name, after.name, run);
  }
}

/** Whether a category has a twin in the other list (`side` is the list it's in). */
export const hasTwin = (list: List, side: 'prod' | 'fin', name: string) => list(side === 'prod' ? FIN_CATS_KEY : PROD_CATS_KEY).some((c: any) => same(c.name, name));

/** The productivity category with the same name as a finance one ("Work › Office supplies" → "Work"), or ''. */
export const prodTwinOf = (list: List, finCat: string) => list(PROD_CATS_KEY).find((c: any) => same(c.name, topCat(finCat)))?.name || '';
