import { DOC_WORD_LABEL } from './docWord';
import { WORD_BUDGET_LABEL } from './wordBudget';
import { DAY_HORIZON, horizonAt, horizonLabel } from './dayHorizon';
import { DAYS, fmtDate, fmtMins, maskLast4, moneyFine } from './util';
import { isFoodBudget } from './dishes';
import { COOL_DOWN, EVERY_DAY } from './workout';
import { MEAL_SLOTS } from './meals';
import { isSealed } from './vault';
import { catIcon, catOptions, FIN_CATS_KEY, nameKey, PROD_CATS_KEY, prodCatNames, prodIcon, SUB_SEP, uniqByName } from './categories';
import { COUNTRIES, INDIAN_CITIES, INDIAN_STATES } from './countries';
import { GST_RATES } from './expenseGst';
import { bankInterestEstimate, OTHER_EXPENSE_BANK } from './bankflow';
import { activities, ACTIVITY_REPEATS, actLists, MONTH_WD } from './activityList';
import { debtDeadlineStatus } from './debts';
import { budgetEmi, budgetPayType } from './budgetEmi';
import { budgetBaseUnitPrice, budgetUnitPriceText } from './baseUnitPrice';

export type RefCreateTarget = { ref: string; noun: string; defaults?: Record<string, unknown> };

export type Field = {
  n: string; // key stored on the row
  l: string; // label
  ic?: string; // icon shown before the label
  // ref = pick a row from another collection, combo = text with suggestions from earlier rows, chips = searchable multi-pick that also takes new values,
  // tags = comma-separated list, file = image / PDF
  t?: 'text' | 'number' | 'date' | 'time' | 'email' | 'url' | 'password' | 'color' | 'checkbox' | 'select' | 'multi' | 'phone' | 'ref' | 'combo' | 'chips' | 'tags' | 'file' | 'checklist' | 'links'; // checklist: tickable items and sub-items; links: items picked from other lists
  o?: any[]; // options for select / multi (strings or {g, o, self?} groups)
  opts?: (list: (k: string) => any[]) => any[]; // options read from the store instead of `o`
  formOpts?: (list: (k: string) => any[], values: FormData) => any[]; // options that also depend on other fields in the current form
  vic?: (list: (k: string) => any[], v: string) => string; // icon shown before a 'select' value (in the dropdown, table and filters)
  m?: boolean; // show as money
  opt?: boolean; // not required
  askFirst?: boolean; // on the form, at the very top (it keeps its place in tables and lists)
  todOf?: string[]; // 'multi' Time of day: filled in from the first of these time fields that's set, as they change (still yours to change)
  qtyIn?: string; // 'chips': each picked one gets a quantity (×), kept as JSON { name: qty } in this (hidden) field
  must?: boolean; // 'select': must be picked to save (while it shows), not just marked *
  sameAs?: [string, string]; // [a tick box, another field]: while it's ticked, this box takes that field's value and can't be changed (e.g. End time "Same as start time")
  follow?: string; // takes that field's value as it changes (e.g. End time follows Due time) until it's changed by hand
  pills?: boolean; // 'select': its choices as big buttons in a row (e.g. the mood faces), not a dropdown
  groups?: [string, string[]][]; // 'multi': its choices under headings (e.g. feelings: pleasant, calm, low, tense)
  setsName?: boolean; // picking a value puts it in the name box (🔗 Link with: the same name links two category lists)
  addOnly?: boolean; // asked only when adding
  stepSchedule?: boolean; // 'checklist': each item can have its own scheduled date and time
  subCat?: boolean; // 'checklist': each item can have its own category (life area), like its activity's
  subWhy?: boolean; // 'checklist': each item can have its own purpose
  budLink?: boolean; // 'checklist': an item can be linked to budget items, songs, words, movies, documentaries, podcasts, videos, books, courses, contacts, people not met, dishes or a meal of the meal plan (today's food), taking the name and photo
  needWhen?: (form: FormData) => boolean; // an 'opt' field that must still be filled in when this holds (e.g. a muscle, except for an every-day exercise)
  copy?: boolean; // shown with a copy to clipboard button
  reset?: boolean; // 'checklist': offers ↺ Reset, which unticks every item
  miss?: boolean; // 'checklist': each item can be marked ✕ missed
  blank?: boolean; // date field that starts empty; a 'number' left empty is saved empty, not 0 (an ingredient's macros: unknown isn't zero)
  mask?: 1 | 2; // 1 = show last 4, 2 = hide completely
  up?: boolean; // store upper-case
  p?: string; // input pattern
  ph?: string; // placeholder
  ref?: string; // collection a 'ref' field points to
  rl?: (r: any) => string; // label for a referenced row
  none?: string; // label of the empty choice for a 'ref' or 'select' field
  default?: string; // value preselected when adding
  now?: boolean; // time field that starts at the current time
  clearTime?: boolean; // optional time with a Clear button
  fileKind?: 'image' | 'pdf'; // document uploads: separate image and PDF slots
  img?: boolean; // file field that only takes photos
  hide?: boolean; // not asked in the form (set by code), still stored and shown in the table
  keepSuggestionsOpen?: boolean; // keep a chips picker open for repeated selections
  swatch?: boolean; // 'chips': each value is a colour's name, shown with a swatch of it
  mulAvg?: [string, string]; // with `mul`: when its price is blank, the average of these two (or whichever is set) is the price
  mul?: [string, string, string?]; // [qty, price, fallback price]: worked out as qty × price (or the fallback when the price is blank; qty blank = 1) and locked while a price is entered; typed in when there's none
  calc?: (vals: Record<string, any>) => number | null; // custom live calculation from the form's values; locks the field when it returns a number, leaves it typeable on null
  filter?: boolean; // always offered in the filter bar, even before the rows differ on it
  ranges?: [string, number, number][]; // a number filtered by range: [label, from (inclusive), to (exclusive)]
  refExtra?: [string, string][] | ((list: (k: string) => any[]) => [string, string][]); // extra [value, label] choices in a 'ref' dropdown besides the referenced rows, e.g. Cash, or businesses
  cc?: string; // country-code field stored alongside a phone field
  yesterday?: boolean; // 'date': a small button beside it that picks yesterday
  unsureFirst?: boolean; // a new row starts with that tick box on
  unsure?: string; // label of a tick box next to a date / time box that saves no value instead (e.g. "Not sure")
  labelWhen?: [string, string[], string]; // another label in the form while another field has one of these values
  hideWhen?: [string, string[]] | [string, string[]][]; // hidden (and cleared) in the form while another field has one of these values (several: while any of them does)
  /** A tick box not asked once the first answer is filled in and differs from the second (a vendor other than the software itself); still shown when ticked, so it can be unticked. */
  notIfOther?: [string, string];
  profileWhen?: (prof: any) => boolean; // field is shown only when the user's profile matches
  oHint?: string; // 'combo' / 'chips': the label shown beside its fixed choices (`o`) in the suggestions
  any?: string; // a choice that counts as every other one when filtering (e.g. a budget's "All seasons")
  showWhen?: [string, string[]] | [string, string[]][]; // the other way round: only shown while another field has one of these values (several: while any of them does)
  linkIf?: (r: any) => boolean; // 'links': only these rows are offered
  links?: [string, string | ((r: any) => string), string, string?][]; // 'links': [collection, name field (or how to name a row), label, photo field] it picks from (stored as "collection:id")
  positive?: boolean; // a number that must be more than 0 to save (an expense's amount)
  quiet?: boolean; // left blank it shows blank, not "Unassigned" (an extra detail most rows won't have)
  amounts?: (r: any) => string; // 'links': ask how much of each linked row, in this unit of it (stored on the link as "coll:id@amount")
  linkNew?: string; // 'links': a name not in the lists can be added to this one of them (e.g. 'sk' adds a new skill) and linked
  legacyLinkNames?: boolean; // 'links': preserve older plain names and match them to the single source when possible
  scan?: import('./docscan').ScanKind; // 'file': read this kind of document's number from the upload into the row's `no`
  noCol?: boolean; // left out of the table view (still in the form and on cards)
  nativeSelect?: boolean;
  optionLabel?: (value: string) => string;
  profileDerive?: (row: any, profile: any) => any;
  derive?: (row: any, list?: (key: string) => any[]) => any; // worked out from the row (not asked, not stored), e.g. time of day from the start time
  fallback?: (row: any) => any; // default display / filter value for older rows where the field wasn't stored yet
  fallbackIc?: (list: (k: string) => any[], row: any) => string; // photo field: icon shown when the row has no photo (e.g. its category's)
  photoFallback?: (list: (key: string) => any[], row: any) => any; // inherited cover when the row has no photo
  coverBg?: (row: any) => string; // photo field: background for a text cover when there is no photo
  maps?: boolean; // address: suggestions while typing, a Google Maps link and a map preview
  crop?: number; // 'file' photo: the shape the ⬚ Crop box starts as (width ÷ height, e.g. 1 for a square profile photo)
  search?: boolean; // 'ref' / 'select' / 'multi': a search box instead of a plain dropdown (long lists, e.g. contacts to delegate to)
  full?: boolean; // takes a whole row of the form (e.g. chips that grow, like a contact's relations)
  noShow?: boolean; // asked in the form but not shown as its own column / card line (the page shows it its own way)
  addHide?: boolean; // not asked when adding (starts at its default), but can be changed when editing
  sl?: (r: any, source?: string) => string; // hint shown next to each 'combo' suggestion
  oBy?: [string, Record<string, string[]>]; // 'combo' suggestions picked by another field's value, e.g. cities by the chosen state
  para?: boolean; // text in paragraphs: a box that grows as you type (Shift + Enter for a new line), shown with its line breaks
  avatar?: boolean; // 'file' photo: without one, a person's initials on a colour by gender (Avatar)
  sec?: string; // the form shows this as a section heading above the field (e.g. '🌐 Social media')
  last?: boolean | number; // shown after the other fields in tables, cards and lists (the form keeps it where it is); numbers set their order
  coverText?: boolean; // 'file' photo: rows without one show their name as the cover
  bare?: boolean; // 'file' photo: rows without one show nothing in its place (no placeholder icon)
  split?: string; // 'select' with grouped choices: asked as two dropdowns — the main choice, then (this label) one of its subs
  alt?: { when: [string, string[]]; opts: (list: (k: string) => any[], dep: string) => any[]; vic?: (list: (k: string) => any[], v: string) => string }; // 'select': other choices while another field has one of these (dep: its value) values ('*' = any)
  create?: string; // 'combo': a name that isn't suggested yet is offered as "＋ Create <create> “…”" (e.g. a new merchant)
  workOnly?: boolean; // 💼 bookkeeping (e.g. the accounting head): not asked or shown in 👤 Personal mode (kept when saved)
  createAs?: [string, string][]; // combo or chips: one "＋ Add “…” as …" per list; picking one adds it there
  noCreate?: boolean; // chips: only configured suggestions may be selected; typing a new value is not allowed
  addNewOptions?: RefCreateTarget[]; // creation targets for a searchable multi-reference field
  addNew?: string; // 'ref': a "＋ Add a new …" choice that creates the row (named as typed) in the referenced list and picks it
  addNewWith?: Record<string, any>; // 'ref' with addNew: more starting values for the row it creates (e.g. a debt you owe)
  logoFrom?: [string, string, string]; // [collection, name field, photo field]: show that row's photo next to a matching 'combo' value or 'chips' name
  web?: boolean; // a web address: typed without https:// is fine, it's added on save
  link?: { tpl: string; from: RegExp }; // social handle: stored as the username (pasted links are trimmed to it), shown as a link built from `tpl`
  refIds?: (list: (k: string) => any[], values: unknown) => string[];
  refsFirst?: boolean; // list referenced rows before extra choices in a multi-select
  rimg?: string; // photo field on the referenced row to show next to a 'ref' label (e.g. a bank logo)
  suggestionPhotos?: Record<string, string>; // photo field for each suggestion source
  suggestionLink?: string; // stores the selected combo suggestion as collection:id in this field
  from?: ([string, string] | [string, string, string] | [string, string, string, (r: any, list: (k: string) => any[]) => string])[]; // [collection, field, label?, after?] pairs a 'combo' / 'chips' field takes suggestions from; the label is shown beside each one, `after` (e.g. a contact's phone) right after the name
  yn?: [string, string]; // labels for a ticked / unticked 'checkbox' (default Yes / No)
  many?: boolean; // 'ref': several can be picked (tick boxes), saved as a list of ids, e.g. Which business
  onlyIf?: (r: any) => boolean; // shown on a row only when this holds (a list's own rows, unlike showWhen in the form)
  tick?: boolean; // a 'yn' checkbox shown in lists as a plain tick box with its label, not a toggle switch
  mini?: boolean; // 'checkbox' shown as a small tick, side by side with the other mini ticks on one line
  wide?: boolean; // the main text box of a form: full width and a little larger (e.g. a task)
  fmt?: (v: any) => string; // how the value is shown in lists (the form still takes the raw value)
  pull?: { fill: string[]; lock: string[]; hide?: boolean }; // hide: the locked fields aren't shown while linked. 'ref': picking a row copies its `fill` fields into the form (still editable) and its `lock` fields (fixed while linked)
  ranked?: boolean; // 'select' whose choices sort in the order listed, not A to Z
  inline?: boolean; // 'select' that can be changed straight from the list, without opening the form
};

export type Collection = { foldSections?: boolean; f: Field[]; sort?: string; asc?: boolean; done?: boolean; name?: string; unique?: string; uniqueIn?: string; noScope?: boolean; sections?: [string, string[]][]; workSections?: [string, string[]][]; subsHideWhen?: [string, string[]]; keepInfo?: string[]; defSort?: string; addDefs?: (list: (k: string) => any[]) => Record<string, string> }; // sections: the form in titled boxes, each [title, field names] ('§ …' a sub-heading, '__pics' the More photos box); fields left out go at the end of the last box // noScope: the Life / Work switch leaves this list alone // name: the field that names a row, when it isn't the first text one; unique: a field no two rows may share (ignoring case and spaces), among rows with the same `uniqueIn` (e.g. parent) when set

const f = (n: string, l: string, ic: string, t: Field['t'] = 'text', x: Partial<Field> = {}): Field => ({ n, l, ic, t, ...x });

const marketingCover = (source: (row: any) => string) => f('photo', 'Cover image', '🖼️', 'file', {
  img: true, opt: true,
  photoFallback: (list, row) => {
    const match = /^(sw|ven):(.+)$/.exec(source(row) || '');
    if (!match) return undefined;
    const [, collection, id] = match;
    const linked = list(collection).find(item => String(item.id) === id);
    return collection === 'sw' ? linked?.photo : linked?.logo;
  },
});
const wordCoverBg = (row: any) => {
  let hash = 0;
  for (const char of String(row.word || '').toLocaleLowerCase()) hash = (Math.imul(hash, 31) + (char.codePointAt(0) || 0)) | 0;
  return `hsl(${Math.abs(hash % 360)} 62% 30%)`;
};

// a category dropdown over the Finance categories, showing each category's icon
/** Which tab a row shows in: Both is on each side, and a row for a business counts as work. */
export type Side = '*' | 'life' | 'work';
export const onSide = (r: any, side: Side) => {
  if (side === '*') return true;
  if (r?.share === 'Personal') return side === 'life';
  const work = r?.share === 'Work' || r?.share === 'Both' || bizIds(r).length > 0;
  return side === 'work' ? work : r?.share === 'Both' || !work;
};
/** What a new row starts as in a tab. */
export const sideDefaults = (side: Side): Record<string, string> => (side === 'work' ? { share: 'Work' } : side === 'life' ? { share: 'Personal' } : {});
// the subjects Study › Subjects starts with (any other can be added there, or typed on a word)
export const WORD_SUBJECTS = ['Psychology', 'Marketing', 'Economics', 'Science', 'Business', 'Finance', 'Philosophy', 'History', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Medicine', 'Technology', 'Law', 'Politics', 'Sociology', 'Spirituality', 'Geography', 'Art', 'Music', 'Language', 'Nutrition', 'Fitness'];
const FIN_CAT_SEL: Partial<Field> = { opts: (l) => catOptions(l(FIN_CATS_KEY)), vic: (l, v) => catIcon(l(FIN_CATS_KEY), v), split: 'Sub-category' };
/** Finance categories for business (Settings › Business): work expenses and budgets, stored like the personal finance ones. */
export const BIZ_CATS_KEY = 'bcat';
export const UNITS = ['g', 'kg', 'ml', 'litre', 'piece', 'dozen', 'packet', 'box', 'bottle', 'bag', 'carton', 'can', 'roll', 'pair', 'set', 'metre', 'feet'];
/** On a new row's form, optional questions wait under "More details"; these are asked straight away. */
export const ASK_FIRST: Record<string, string[]> = {
  adh: ['docImage', 'docPdf'], pan: ['docImage', 'docPdf'], vid: ['docImage', 'docPdf'], bcert: ['docImage', 'docPdf'], dlc: ['docImage', 'docPdf'], psp: ['docImage', 'docPdf'], msh: ['docImage', 'docPdf'],
  wp: ['mus'], debt: ['name', 'con', 'date'], meal: ['food', 'photo', 'cal'], dish: ['photo', 'cuisine', 'mtype', 'dkind', 'ingr', 'cal', 'pro', 'carb', 'fat', 'fib', 'season', 'notes'], hab: ['share'], word: ['area', 'prio', 'subj'], goal: ['biz', 'horizon', 'start'], sch: ['uses', 'why'], schi: ['uses', 'why'], scho: ['uses', 'why'], scha: ['uses', 'why'], schs: ['uses', 'why'], schos: ['uses', 'why'], schsn: ['uses', 'why'], scht: ['uses', 'why'], mus: ['url'], con: ['phone', 'photo', 'close', 'biz'], bud: ['activitySync', 'activityKey', 'pcatg', 'tags', 'idealName', 'minName', 'curName', 'photo', 'plc', 'ctype', 'cdir', 'use', 'brands', 'merch', 'qty', 'ideal', 'min', 'cur', 'lim', 'sw', 'inBag'], exp: ['pcatg', 'tags', 'brand', 'merch', 'qty', 'unit', 'bud'], inc: ['con', 'bank'], sw: ['plat', 'vendor', 'photo', 'isVen', 'emailAccount'],
  prodcat: ['gstRate'], video: ['prio', 'tags'], ven: ['web', 'phone', 'email', 'logo'], pw: ['user', 'email', 'pw', 'url', 'brand'], bank: ['bal'], todo: ['plc', 'from', 'to', 'due', 'dur'], edu: ['course', 'from', 'addr'], plc: ['loc', 'photo', 'carpet', 'super'],   cdoc: ['docImage', 'docPdf', 'expd'],
  sk: ['goodEnough', 'subSkills', 'whyWant', 'prereq', 'whyNow', 'avoidPassive', 'doingFor', 'quitPlan', 'timePerDay'],
};
export const DEFAULT_BIZ_CATS: [string, string][] = [['Raw materials / Ingredients', '🧺'], ['Packaging', '📦'], ['Rent', '🏠'], ['Salaries & wages', '👥'], ['Utilities', '💡'], ['Marketing & ads', '📣'], ['Equipment', '🛠️'], ['Delivery & transport', '🚚'], ['Licences, fees & taxes', '🧾'], ['Software & subscriptions', '💻'], ['Other', '📌']];

/** Relationship categories and their terms, editable in Settings › Relationships. */
export const REL_CATS_KEY = 'rcat';
export const DEFAULT_REL_CATS: [string, string, string[]][] = [
  ['Family', '👨‍👩‍👧', ['Parents', 'Parent', 'Grandparent', 'Brother', 'Sister', 'Uncle', 'Aunt', 'Mama', 'Mami', 'Chacha', 'Chachi', 'Mausi', 'Mausa']],
  ['Friends', '🤝', []], ['Co-workers', '💼', []], ['Partner', '❤️', []], ['Acquaintance', '👋', []], ['Professional', '💼', ['🛒 Customer', '🏪 Vendor', '👥 Team', 'Operator', 'Competitor', 'Broker']], ['Other', '🧑', []],
];
/* Relationship categories nest like sub-tasks: a row's `parent` is another category's id ("Family" › "Parent" › "Mother").
 * A contact's relation is the path of names, e.g. "Family › Parent › Mother". */
const relRows = (l: (k: string) => any[]) => l(REL_CATS_KEY).filter((r: any) => String(r.name || '').trim());
/** The names from the main category down to this one, joined with › . */
export const relPath = (rows: any[], row: any): string => {
  const names: string[] = [];
  for (let r = row, seen = new Set<string>(); r && !seen.has(String(r.id)); r = rows.find((x: any) => String(x.id) === String(r.parent || ''))) {
    seen.add(String(r.id));
    names.unshift(String(r.name).trim());
  }
  return names.join(SUB_SEP);
};
/** Main categories are Personal or Professional (Settings › Relationships has a tab for each); sub-categories follow theirs. */
export const REL_SIDES = ['Personal', 'Professional'] as const;
export const relSideOf = (rows: any[], row: any): string => {
  for (let r = row, seen = new Set<string>(); r && !seen.has(String(r.id)); ) {
    seen.add(String(r.id));
    const up = rows.find((x: any) => String(x.id) === String(r.parent || ''));
    if (!up) return r.side || 'Personal';
    r = up;
  }
  return 'Personal';
};
/** Every category's path (only one side's, when given), each main category followed by everything under it, in the order set in Settings. */
export const relCatValues = (l: (k: string) => any[], side?: string) => {
  const all = relRows(l);
  const rows = side ? all.filter((r: any) => relSideOf(all, r) === side) : all;
  const ids = new Set(rows.map((r: any) => String(r.id)));
  const ordered = rows.map((r, i) => [r, i] as const).sort(([a, i], [b, j]) => (a.ord ?? 1e9) - (b.ord ?? 1e9) || i - j).map(([r]) => r);
  const out: string[] = [], seen = new Set<string>();
  const walk = (r: any) => {
    if (seen.has(String(r.id))) return;
    seen.add(String(r.id));
    const p = relPath(rows, r);
    if (!out.includes(p)) out.push(p);
    ordered.filter((c: any) => String(c.parent || '') === String(r.id)).forEach(walk);
  };
  ordered.filter((r: any) => !r.parent || !ids.has(String(r.parent))).forEach(walk);
  return out;
};
/** Main categories with the paths under them ("Parent › Mother"), for dropdowns that pick a category then a sub-relation. */
export const relCatOptions = (l: (k: string) => any[], side?: string) => {
  const groups = new Map<string, string[]>();
  relCatValues(l, side).forEach((v) => { const [top, ...rest] = v.split(SUB_SEP); if (!groups.has(top)) groups.set(top, []); if (rest.length) groups.get(top)!.push(rest.join(SUB_SEP)); });
  return [...groups].map(([g, o]) => (o.length ? { g, o, self: true } : g));
};
/** The icon of a relation: its own, else the nearest category above it with one. */
export const relCatIcon = (l: (k: string) => any[], value: string) => {
  const rows = relRows(l);
  const byPath = new Map(rows.map((r: any) => [relPath(rows, r), r]));
  const parts = String(value || '').split(SUB_SEP);
  for (let n = parts.length; n > 0; n--) { const ic = byPath.get(parts.slice(0, n).join(SUB_SEP))?.icon; if (ic) return ic; }
  return '';
};
// until they're set up in Settings › Business, the starting set
export const bizCatList = (l: (k: string) => any[], scopes?: string[]) => {
  const all = l(BIZ_CATS_KEY);
  if (!all.length) return DEFAULT_BIZ_CATS.map(([name, icon], i) => ({ id: i + 1, name, icon, subs: [] }));
  const selected = scopes === undefined ? all : all.filter((c: any) => !c.scope || scopes.includes(String(c.scope)));
  const merged = new Map<string, any>();
  selected.forEach((c: any) => {
    const key = String(c.name || '').trim().toLowerCase();
    if (!key) return;
    const old = merged.get(key);
    merged.set(key, old ? {
      ...old,
      icon: old.icon || c.icon,
      subs: [...new Set([...(old.subs || []), ...(c.subs || [])])],
      subIc: { ...(c.subIc || {}), ...(old.subIc || {}) },
    } : c);
  });
  return [...merged.values()];
};
/** For something related to both: personal and business categories together; one in both lists has the sub-categories of each. */
export const bothCats = (l: (k: string) => any[], scopes?: string[]) => {
  const out = new Map<string, any>();
  [...l(FIN_CATS_KEY), ...bizCatList(l, scopes)].forEach((c: any) => {
    const key = String(c.name || '').trim().toLowerCase();
    if (!key) return;
    const had = out.get(key);
    out.set(key, had ? { ...had, icon: had.icon || c.icon, subs: [...new Set([...(had.subs || []), ...(c.subs || [])])] } : c);
  });
  return [...out.values()];
};
const selectedBizScopes = (values: FormData) => values.getAll('biz').map(String).filter(Boolean);
// the expense / budget category list: 💼 Work has the business ones, 👥 Both has both
const bizCats = (when: [string, string[]]): Field['alt'] => ({ when, opts: (l, dep) => catOptions(dep === 'Both' ? bothCats(l) : bizCatList(l)), vic: (l, v) => catIcon(bothCats(l), v) });

const knownSince = (r: any) => {
  const firstMet = [r.metOnline, r.met].filter(Boolean).sort()[0];
  if (!firstMet) return '—';
  const met = new Date(`${firstMet}T00:00:00`);
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  const days = Math.max(0, Math.floor((todayDate.getTime() - met.getTime()) / 86400000));
  return `${days} day${days === 1 ? '' : 's'}`;
};

/** 📒 Accounting heads (lib/accounts): what an expense or money in is to the books, and when a debt falls due. */
// ↩️ refunds aren't expenses: one you give back is Money Out › Refunds given (`rfd`) and cuts revenue; one you get back (Money In › Refund) cuts running costs
export const EXP_HEADS = ['Operating expense', 'Cost of goods sold', 'Asset purchase', 'Investment made', 'Loan repayment', 'Owner’s drawings'];
export const INC_HEADS = ['Revenue', 'Other income', 'Refund received', 'Loan received', 'Loan recovered', 'Capital introduced', 'Asset sale'];
export const DEBT_TERMS = ['Short term (due within a year)', 'Long term'];
const ACCT_PH = '— Worked out for you';
export const TODO_STATUS = ['Not started', 'In progress', 'On hold', 'Completed'];
export const TIME_HORIZONS = ['1 hour', '1 day', '1 week', '1 month', '1 quarter', '1 year', '3 years', '5 years', '10 years', 'Lifetime'];
/** A task still to do. Tasks saved before Todo had a status only have `done`. */
export const todoOpen = (r: any) => (r.status ? r.status !== 'Completed' : !r.done);

/** Businesses that get their own tab in Expenses, Budget and Contacts: open ones (not Closed / Sold) not switched off in Settings › Business. */
/** 🏭 An organization's business natures: it can have several (a list); one saved before stays one. */
export const naturesOf = (v: any): string[] => [...new Set(([] as any[]).concat(v ?? []).map((x) => String(x ?? '').trim()).filter(Boolean))];
/** 🏭 The usual business natures (Lists › Business natures starts with these, and any you add). */
export const BIZ_NATURES = ['Manufacturer', 'Wholesaler / Distributor', 'Retailer', 'Service provider', 'Trader', 'E-commerce', 'Real estate developer', 'Consultant / Agency', 'Freelancer', 'Government', 'Non-profit', 'Other'];
/** 🎯 An organization's lead status: not a lead, not contacted, not reachable, interested (hot / warm / cold), customer, not interested. */
/** ✨ a feature, from idea to release */
export const FEAT_STATUS = ['Idea', 'Planned', 'In progress', 'Testing', 'Released', 'On hold', 'Dropped'];
export const LEAD_STATUS = ['Not a lead', 'Not contacted', 'Not reachable', { g: 'Interested lead', self: true, o: ['Hot lead', 'Warm lead', 'Cold lead'] }, 'Customer', 'Not interested'];
/** 🎯 A contact lead's status: the same steps, without Customer / Not a lead (its Professional Relationship says that). */
export const CON_LEAD_STATUS = LEAD_STATUS.filter((x) => x !== 'Not a lead' && x !== 'Customer');
const LEAD_IC: Record<string, string> = { 'Not a lead': '⚪', 'Not contacted': '📭', 'Not reachable': '📵', 'Interested lead': '🙋', 'Hot lead': '🔥', 'Warm lead': '🌤️', 'Cold lead': '🧊', Customer: '🛒', 'Not interested': '🚫' };
export const leadIc = (v: string) => LEAD_IC[String(v || '').split(' › ').pop() || ''] || '';
/** Its lead status, or (saved before Lead status was asked) Customer / Interested lead from the old ticks; '' when none. */
export const leadStatus = (v: any): string => v?.lstat || (v?.isCust ? 'Customer' : v?.isLead ? 'Interested lead' : '');
/** In Leads: any lead status but Customer and Not a lead. In Customers: Customer. */
export const isLeadOrg = (v: any) => { const s = leadStatus(v); return !!s && s !== 'Customer' && s !== 'Not a lead'; };
export const isCustOrg = (v: any) => leadStatus(v) === 'Customer';

/** Older password rows were identified as mail accounts before they had a Type field. */
export const isEmailAccount = (r: any) => r.type
  ? r.type === 'Email'
  : /mail|gmail|outlook|yahoo|hotmail|proton/i.test(`${r.site || ''} ${r.url || ''} ${r.email || ''}`);
export const tabBiz = (list: (k: string) => any[]) => list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && !b.noTab);

// personal (blank) or one of your businesses (Work › Business), for keeping a business's expenses and contacts apart
/** The businesses (or jobs, "wk:<id>") a row is for: Which business can hold one or several. */
export const bizIds = (r: any): string[] => ([] as any[]).concat(r?.biz ?? []).map(String).filter(Boolean);
/** Whether a row is for that business (or job). */
/** 🗂️ "All": a row for every business and job (picked as All in "Which business / job"). */
export const ALL_BIZ = '*';
export const ALL_BIZ_LABEL = '🗂️ All businesses & jobs';
export const inBiz = (r: any, id: any) => { const ids = bizIds(r); return ids.includes(String(id)) || ids.includes(ALL_BIZ); };
/** 🤝 who a row is delegated to, as a list (one or more; older rows hold one). */
export const delegIds = (v: any): string[] => ([] as any[]).concat(v ?? []).map(String).filter(Boolean);
export const BIZ_F = f('biz', 'For business', '🏢', 'ref', { ref: 'biz', rl: (r) => r.name, none: '— Personal', opt: true, noCol: true });
/** Asked first on a list with All / Personal / Work tabs. */
/** 🧱 Problems: kinds (a 🚫 No habit is a habit to stop) and status (the first is active; the rest are past) */
export const PROB_KINDS = ['🚫 No habit (a habit to stop)', '❤️ Health', '🧠 Mind', '💰 Money', '👥 Relationships', '💼 Work', '🏠 Home', '📚 Study', '🧩 Other'];
export const PROB_STATUS = ['🔴 Active', '✅ Solved'];
const SIDE_F = (): Field[] => [f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }), { ...BIZ_F, l: 'Which business', many: true, showWhen: ['share', ['Work', 'Both']] }];

/** 📈 Investment types in Finance › Investment. */
export const INV_TYPES = ['Stocks', 'Bonds', 'Mutual fund', 'Gold', 'Silver', 'Cryptocurrency', 'Business', 'Real estate', 'Other'];

export const INV_TYPE_ICONS: Record<string, string> = {
  Stocks: '📈', Bonds: '📜', 'Mutual fund': '📊', Gold: '🥇', Silver: '🥈',
  Cryptocurrency: '🪙', Business: '💼', 'Real estate': '🏠', Other: '🗂️',
};

/** Canonical investment type label (older rows may say Mutual Fund / Crypto / Real Estate). */
export const invTypeLabel = (type: unknown): string => {
  const raw = String(type || '').trim();
  const t = raw.includes(' › ') ? raw.split(' › ').pop()!.trim() : raw;
  const lower = t.toLowerCase();
  if (lower === 'mutual fund') return 'Mutual fund';
  if (lower === 'crypto' || lower === 'cryptocurrency') return 'Cryptocurrency';
  if (lower === 'real estate') return 'Real estate';
  return INV_TYPES.find((x) => x.toLowerCase() === lower) || t || 'Other';
};

/** Type-specific details of an investment, as short label:value parts for showing under its name. */
export function invTypeDetails(r: any): string[] {
  const t = invTypeLabel(r.type);
  const has = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== '';
  const num = (v: unknown) => (has(v) ? Number(v).toLocaleString('en-IN', { maximumFractionDigits: 4 }) : '');
  const out: string[] = [];
  const push = (label: string, val: string) => { if (val) out.push(label ? `${label}: ${val}` : val); };
  if (t === 'Stocks') {
    push('', [r.stkSym, r.stkExch].filter(has).map(String).join(' · '));
    if (has(r.stkQty)) push('Shares', num(r.stkQty));
    if (has(r.stkAvg)) push('Avg buy', moneyFine(Number(r.stkAvg)));
    push('Sector', String(r.stkSector || '').trim());
  } else if (t === 'Bonds') {
    push('Issuer', String(r.bndIssuer || '').trim());
    if (has(r.bndCoupon)) push('Coupon', `${num(r.bndCoupon)}%`);
    if (has(r.bndFace)) push('Face value', moneyFine(Number(r.bndFace)));
    if (has(r.bndMat)) push('Matures', fmtDate(String(r.bndMat)));
    push('Rating', String(r.bndRating || '').trim());
  } else if (t === 'Mutual fund') {
    push('Fund house', String(r.mfAmc || '').trim());
    push('Category', String(r.mfCat || '').trim());
    if (has(r.mfUnits)) push('Units', num(r.mfUnits));
    if (has(r.mfNav)) push('NAV', moneyFine(Number(r.mfNav)));
    if (has(r.mfSip)) push('SIP/mo', moneyFine(Number(r.mfSip)));
    push('Folio', String(r.mfFolio || '').trim());
  } else if (t === 'Gold') {
    push('Form', String(r.goldForm || '').trim());
    push('Purity', String(r.goldPurity || '').trim());
    if (has(r.goldWt)) push('Weight', `${num(r.goldWt)} g`);
    if (has(r.goldRate)) push('Rate/g', moneyFine(Number(r.goldRate)));
  } else if (t === 'Silver') {
    push('Form', String(r.silvForm || '').trim());
    push('Purity', String(r.silvPurity || '').trim());
    if (has(r.silvWt)) push('Weight', `${num(r.silvWt)} g`);
    if (has(r.silvRate)) push('Rate/g', moneyFine(Number(r.silvRate)));
  } else if (t === 'Cryptocurrency') {
    push('Coin', String(r.cryCoin || '').trim());
    if (has(r.cryQty)) push('Units', num(r.cryQty));
    if (has(r.cryAvg)) push('Avg buy', moneyFine(Number(r.cryAvg)));
    push('Wallet / exchange', String(r.cryWallet || '').trim());
  } else if (t === 'Business') {
    push('Business', String(r.busName || '').trim());
    if (has(r.busStake)) push('Stake', `${num(r.busStake)}%`);
    push('Role', String(r.busRole || '').trim());
    if (has(r.busDate)) push('Invested on', fmtDate(String(r.busDate)));
  } else if (t === 'Real estate') {
    push('Property', String(r.reKind || '').trim());
    push('Location', String(r.reLoc || '').trim());
    if (has(r.reArea)) push('Area', `${num(r.reArea)} sq ft`);
    if (has(r.reRent)) push('Rent/mo', moneyFine(Number(r.reRent)));
  } else {
    push('', String(r.othDetails || '').trim());
  }
  return out;
}

/** My part of a group expense (equal split: total ÷ (people + me); a set amount; or all of it when I pay all); the whole amount when personal. */
export const myShare = (e: any) => {
  const amt = +e.amt || 0;
  if (e.share !== 'Group' || e.split === 'I pay all') return amt;
  if (e.split === 'My share is a set amount' && e.mine !== '' && e.mine != null) return Math.min(amt, +e.mine || 0);
  return Math.round((amt / ([].concat(e.with || []).length + 1)) * 100) / 100;
};
/** What a group expense settles to: + others owe me (I paid), − I owe (someone else paid). */
export const groupOwed = (e: any) => (e.share !== 'Group' ? 0 : e.payer === 'Someone else paid' ? -myShare(e) : (+e.amt || 0) - myShare(e));
export const RECUR = ['One-time', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Every 5 years'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const PAY_METHODS = ['UPI', 'Cash', 'Debit card', 'Credit card', 'Net banking', 'Wallet', 'Other'];
// [code, label]
export const CURRENCIES: [string, string][] = [
  ['INR', '₹ Indian Rupee'], ['USD', '$ US Dollar'], ['EUR', '€ Euro'], ['GBP', '£ British Pound'], ['AED', 'AED UAE Dirham'],
  ['SAR', 'SAR Saudi Riyal'], ['SGD', 'S$ Singapore Dollar'], ['AUD', 'A$ Australian Dollar'], ['CAD', 'C$ Canadian Dollar'],
  ['JPY', '¥ Japanese Yen'], ['CNY', '¥ Chinese Yuan'], ['CHF', 'CHF Swiss Franc'], ['NPR', 'Rs Nepalese Rupee'], ['LKR', 'Rs Sri Lankan Rupee'], ['BDT', '৳ Bangladeshi Taka'],
];
export const WATCH = ['To watch', 'Watching', 'Watched'];
// IMDb's genre list
export const MOVIE_GENRES = [
  'Action', 'Adventure', 'Animation', 'Biography', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History',
  'Horror', 'Music', 'Musical', 'Mystery', 'Romance', 'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western',
];
// language suggestions for contacts, profile, books, movies, documentaries, music and words (anything else can be typed in)
export const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Marathi', 'Telugu', 'Tamil', 'Gujarati', 'Urdu', 'Kannada', 'Odia', 'Malayalam', 'Punjabi', 'Assamese', 'Sanskrit', 'Arabic', 'French', 'German', 'Spanish', 'Japanese', 'Mandarin', 'Korean', 'Russian', 'Portuguese', 'Italian', 'Turkish', 'Persian'];
const LANG_FROM: [string, string][] = [['pod', 'lang'], ['mv', 'lang'], ['wser', 'lang'], ['bk', 'lang'], ['dcm', 'lang'], ['mus', 'lang'], ['word', 'lang'], ['crs', 'lang'], ['video', 'lang'], ['blog', 'lang']];
const LANG_F = (x: Partial<Field> = {}) => f('lang', 'Language', '🗣️', 'combo', { opt: true, o: LANGUAGES, from: LANG_FROM, ph: 'Search or type a language', ...x });

// people you know of but haven't met (Relationships › Not Met): authors, directors, artists… picked from book / movie / music forms
export const NOT_MET_ROLES = ['Author', 'Director', 'Showrunner', 'Actor', 'Musician / Artist', 'Lyricist', 'Instructor', 'Speaker', 'Creator / YouTuber', 'Athlete', 'Entrepreneur', 'Leader', 'Other'];
/**
 * The "📚 Learning resources" group (Lists menu): Books, Courses, Movies, Web series, Documentaries, Favourite Music and Videos, as
 * [collection, name field, label, photo field] for a 'links' field that picks from any of them.
 */
export const LEARNING_RESOURCES: [string, string, string, string][] = [
  ['bk', 'title', '📖 Book', 'photo'], ['crs', 'title', '🎓 Course', 'photo'], ['mv', 'title', '🎬 Movie', 'photo'],
  ['wser', 'title', '📺 Web series', 'photo'],
  ['dcm', 'title', '📽️ Documentary', 'photo'], ['mus', 'title', '🎵 Music', 'photo'], ['video', 'title', '▶️ Video', 'photo'],
  ['pod', 'title', '🎙️ Podcast', 'photo'], ['blog', 'title', '📰 Blog', 'photo'],
];
// a business or job of yours can also be a vendor or a software you use personally
const OWN_WORK: [string, string, string][] = [['biz', 'name', '🏢 Business'], ['wk', 'company', '💼 Job']];
// the same as the Meal planner's headings
/** a food category (as the Food logger and dishes see it): Diet, food, grocery, ingredients, kitchen */
const FOOD_CAT = '~diet|food|grocer|ingredient|kitchen|cogs';
const MEAL_TYPES = MEAL_SLOTS.map(([, l]) => l);
const NOT_MET_PICK: Partial<Field> = { opt: true, from: [['nm', 'name']], sl: (r) => [].concat(r.roles || []).join(', '), logoFrom: ['nm', 'name', 'photo'] };
// Doc checklist: is a photocopy / the original ready to hand over?
const READY_F = [
  f('updated', 'Updated?', '✅', 'checkbox', { mini: true }),
  f('copy', 'Photo copy ready?', '🖨️', 'checkbox', { yn: ['Ready', 'Not ready'], mini: true }),
  f('orig', 'Original card ready?', '🪪', 'checkbox', { yn: ['Ready', 'Not ready'], mini: true }),
];
// 📄 Docs ↔ 🎯 Budget: a document that costs money (an Aadhaar update fee, a passport fee…) linked to its budget item, both ways
const docName = (t: string) => (r: any) => [t, r.no && !isSealed(r.no) ? maskLast4(r.no) : ''].filter(Boolean).join(' ');
export const DOC_LINKS: [string, string | ((r: any) => string), string][] = [
  ['adh', docName('Aadhaar Card'), '🪪 Aadhaar'], ['pan', docName('PAN Card'), '💳 PAN'], ['vid', docName('Voter ID'), '🗳️ Voter ID'],
  ['bcert', docName('Birth Certificate'), '📜 Birth certificate'], ['dlc', (r) => docName(r.kind || 'Driving Licence')(r), '🚗 Licence'],
  ['psp', docName('Passport'), '🛂 Passport'], ['msh', (r) => r.qual || 'Marksheet', '🎓 Marksheet'], ['cdoc', 'title', '📄 Document'],
];
// "Add in budget?": ticked, the document gets a budget item for what it costs (a fee, a renewal), linked both ways
const DOC_WORD_F = () => f('inWords', DOC_WORD_LABEL, '🔤', 'checkbox', { noCol: true, noShow: true });
const BUD_ASK_F = (): Field[] => [f('inBud', 'Add in budget?', '🎯', 'checkbox', { noShow: true }), f('budCost', 'Cost', '💵', 'number', { m: true, opt: true, noCol: true, noShow: true, ph: 'e.g. government charges', showWhen: ['inBud', ['on']] })];

export const MUSIC_GENRES = [
  'Pop', 'Rock', 'Hip-Hop / Rap', 'R&B / Soul', 'Electronic / Dance', 'Indie', 'Jazz', 'Blues', 'Classical', 'Country', 'Folk',
  'Metal', 'Punk', 'Reggae', 'Latin', 'K-Pop', 'Bollywood', 'Indian Classical', 'Sufi', 'Devotional', 'Lo-fi', 'Soundtrack', 'Other',
];
// Common bookstore genres, fiction first
export const BOOK_GENRES = [
  'Literary Fiction', 'Classics', 'Mystery & Thriller', 'Crime', 'Romance', 'Science Fiction', 'Fantasy', 'Horror', 'Historical Fiction',
  'Young Adult', "Children's", 'Graphic Novel & Comics', 'Poetry', 'Short Stories',
  'Biography & Memoir', 'Self-help', 'Business & Finance', 'History', 'Science & Technology', 'Philosophy', 'Psychology',
  'Religion & Spirituality', 'Health & Fitness', 'Politics & Society', 'Travel', 'Cookbooks', 'Art & Design', 'Education & Reference',
];
export const PLATS = ['Mobile application', 'Web application', 'Desktop application', 'Browser extension'];
export const AREAS = ['Overview', 'Finance', 'Physical', 'Diet', 'Relationships', 'Work', 'Todo', 'Habits', 'Calendar', 'Journal', 'Lists', 'Photos', 'Docs', 'Settings', 'Other'];
export const COUNTRY_CODES: [string, string][] = [
  ['+91', '🇮🇳'], ['+1', '🇺🇸'], ['+44', '🇬🇧'], ['+61', '🇦🇺'], ['+971', '🇦🇪'], ['+65', '🇸🇬'], ['+977', '🇳🇵'],
  ['+94', '🇱🇰'], ['+880', '🇧🇩'], ['+92', '🇵🇰'], ['+49', '🇩🇪'], ['+33', '🇫🇷'], ['+81', '🇯🇵'], ['+86', '🇨🇳'],
  ['+966', '🇸🇦'], ['+974', '🇶🇦'], ['+60', '🇲🇾'], ['+27', '🇿🇦'], ['+64', '🇳🇿'], ['+7', '🇷🇺'],
];

// Todo, Habits, Schedule and Time Tracker share the life areas from Lists › Life Areas
const PROD_OPTS = (l: (k: string) => any[]) => prodCatNames(l(PROD_CATS_KEY));
// shows each life area's icon in dropdowns, tables and filters
const PROD_VIC = (l: (k: string) => any[], v: string) => prodIcon(l(PROD_CATS_KEY), v);

// designations / roles saved anywhere are suggested everywhere
const DESIG_FROM: [string, string][] = [['role', 'name'], ['con', 'desig'], ['wk', 'role']];

// weekly schedule activities (used by both the current and the ideal schedule)
/* ---------- Time of day: from a start / due time ---------- */
export const TIMES_OF_DAY: string[] = DAY_HORIZON.map(horizonLabel);
export function timeOfDay(time?: string, starts?: unknown) {
  const period = horizonAt(time, starts);
  return period ? horizonLabel(period) : '';
}
/** How long until a task is due: "2 days, 3 hours, 15 minutes left" (or "… overdue"); a due date without a time means the end of that day. */
export function todoLeft(r: any) {
  if (!r.due || r.status === 'Completed') return '';
  const ms = new Date(`${r.due}T${r.dueT || '23:59'}`).getTime() - Date.now();
  if (Number.isNaN(ms)) return '';
  const all = Math.floor(Math.abs(ms) / 60000), d = Math.floor(all / 1440), h = Math.floor((all % 1440) / 60), m = all % 60;
  const part = (n: number, u: string) => `${n} ${u}${n === 1 ? '' : 's'}`;
  const txt = [d ? part(d, 'day') : '', d || h ? part(h, 'hour') : '', part(m, 'minute')].filter(Boolean).join(', ');
  return ms < 0 ? `${txt} overdue` : `${txt} left`;
}
/** The times of day a habit is done: from its start time, else as picked (it can be several). */
export const habTimes = (habit: any, starts?: unknown): string[] => {
  const label = timeOfDay(habit.from || habit.to, starts);
  return label ? [label] : ([] as string[]).concat(habit.todSet || []);
};
const TOD_F = (from: string) => f('tod', 'Time of day', '🕰️', 'select', {
  o: TIMES_OF_DAY, filter: true, derive: (r) => timeOfDay(r[from]),
  profileDerive: (r, profile) => timeOfDay(r[from], profile?.dayHorizon),
});

/** "💼 Acme · Developer" for a job (Work › Job). */
export const jobLabel = (r: any) => `💼 ${r.company || 'Job'}${r.role ? ' · ' + r.role : ''}`;
/** Jobs can use the logo of the company saved in Organizations or Businesses. */
export function workOptionLogo(list: (key: string) => any[], value: string, kind: 'biz' | 'wk' = 'biz') {
  const id = value.replace(/^(biz|wk):/, '');
  if (!id || id === '*' || value.startsWith('frl:')) return undefined;
  const business = value.startsWith('biz:') || (kind === 'biz' && !value.startsWith('wk:'));
  if (business) return list('biz').find(row => String(row.id) === id)?.logo;
  const job = list('wk').find(row => String(row.id) === id);
  const company = nameKey(job?.company);
  return job?.logo || (company ? [...list('ven'), ...list('biz')].find(row => row.logo && nameKey(row.name) === company)?.logo : undefined);
}
/** Work an entry is for: a job (stored as its id) or a business (stored as "biz:<id>"). */
// the job / business / client a Work-category time entry is for (asked only when the category is Work)
// the job, business or freelance client a Work row is for, shown once `on` (its category field) is Work
const WORK_SUB = (on: string) => f('work', 'Subcategory', '💼', 'ref', { showWhen: [on, ['Work']], ref: 'wk', rl: jobLabel, none: '—', refExtra: (l) => [...l('biz').map((b: any) => [`biz:${b.id}`, `🏢 ${b.name}`] as [string, string]), ...l('frl').map((x: any) => [`frl:${x.id}`, `🤝 ${x.client}${x.prof ? ` · ${x.prof}` : ''}`] as [string, string])] });
export const WORK_F = WORK_SUB('cat');

/** Business areas (Lists › Areas), stored as `wcat`: what a Work task, habit, schedule activity or time entry is about, nesting like
 * relationship categories ("Kitchen › Prep"), each with an icon. Stored as the path of names. */
export const WORK_CATS_KEY = 'wcat';
const wcatRows = (l: (k: string) => any[]) => l(WORK_CATS_KEY).filter((r: any) => String(r.name || '').trim());
export const wcatValues = (l: (k: string) => any[]) => {
  const rows = wcatRows(l), ids = new Set(rows.map((r: any) => String(r.id)));
  const ordered = rows.map((r, i) => [r, i] as const).sort(([a, i], [b, j]) => (a.ord ?? 1e9) - (b.ord ?? 1e9) || i - j).map(([r]) => r);
  const out: string[] = [], seen = new Set<string>();
  const walk = (r: any) => {
    if (seen.has(String(r.id))) return;
    seen.add(String(r.id));
    const p = relPath(rows, r);
    if (!out.includes(p)) out.push(p);
    ordered.filter((c: any) => String(c.parent || '') === String(r.id)).forEach(walk);
  };
  ordered.filter((r: any) => !r.parent || !ids.has(String(r.parent))).forEach(walk);
  return out;
};
// its own icon, else the nearest category above it with one
export const wcatIcon = (l: (k: string) => any[], v: string) => {
  const rows = wcatRows(l), byPath = new Map(rows.map((r: any) => [relPath(rows, r), r]));
  const parts = String(v || '').split(SUB_SEP);
  for (let n = parts.length; n > 0; n--) { const ic = byPath.get(parts.slice(0, n).join(SUB_SEP))?.icon; if (ic) return ic; }
  return '';
};
/** Asked once the life area is Work. */
/**
 * 📌 Pinned to the top of its list: kept as `pinned` (a time). Places' `pin` is their PIN code, so it never counts; an
 * early pin saved as `pin` (a time, not a PIN code) still does, until it's unpinned.
 */
export const isPinned = (r: any) => !!r?.pinned || (typeof r?.pin === 'number' && r.pin > 1e11);
/** The change that pins or unpins a row. */
export const pinPatch = (r: any) => (isPinned(r) ? { pinned: undefined, ...(typeof r?.pin === 'number' && r.pin > 1e11 ? { pin: undefined } : {}) } : { pinned: Date.now() });
export const WCAT_F = f('wcat', 'Business area', '🧩', 'select', { opts: wcatValues, vic: wcatIcon, none: '—', opt: true, filter: true, showWhen: [['cat', ['Work']], ['biz', ['*']]] }); // or once a business is picked

// how often a schedule activity or habit repeats; shared (rolled up) between an activity and its linked habit
export const REPEAT = ACTIVITY_REPEATS.slice(1);
export { MONTH_WD };
export const NTH = ['1st', '2nd', '3rd', '4th', 'Last'];
/** Whether a date is the nth weekday of its month, e.g. the 4th Sunday or the last Friday. */
export function isNthWeekday(d: Date, nth: string, day: string) {
  if (!nth || !day || DAYS[(d.getDay() + 6) % 7] !== day) return false;
  if (nth === 'Last') return d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Math.ceil(d.getDate() / 7) === NTH.indexOf(nth) + 1;
}
/** "4th Sunday of the month", for showing how a monthly one repeats. */
export const monthlyLabel = (r: any) => ((Array.isArray(r?.rec) ? r.rec.includes('Monthly') : r?.rec === 'Monthly') && r?.mby === MONTH_WD && r?.mnth && r?.mwd ? `${r.mnth} ${r.mwd} of the month` : '');
const REPEAT_F: Field[] = [
  f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
  f('rec', 'Repeats', '🔁', 'select', { o: REPEAT }),
  // 📆 monthly on a weekday of the month, e.g. the 4th Sunday (else the same date each month, from Starts on)
  f('mby', 'Monthly on', '📆', 'select', { o: [MONTH_WD], none: 'Same date each month', opt: true, noCol: true, showWhen: ['rec', ['Monthly']] }),
  f('mnth', 'Which', '#️⃣', 'select', { o: NTH, opt: true, noCol: true, inline: true, showWhen: ['mby', [MONTH_WD]] }),
  f('mwd', 'Day', '📆', 'select', { o: DAYS, opt: true, noCol: true, inline: true, showWhen: ['mby', [MONTH_WD]] }),
  f('days', 'Days (for weekly)', '📆', 'multi', { o: DAYS, opt: true, showWhen: ['rec', ['Weekly']] }),
  f('start', 'Starts on (sets the day for monthly / quarterly / yearly)', '📅', 'date', { blank: true, hideWhen: ['rec', ['Daily']], noCol: true }),
];
// what a workout day / exercise works on (pick one, or type your own)
export const VIA = ['Equipment', 'Bodyweight'];
/** 🛍️ Product categories (Lists › Product Categories): what kind of thing an expense or budget item is, the same for personal and work. */
export const PRODCAT_KEY = 'prodcat';
export const PRODUCT_CATS = ['Stationery', 'Electronics', 'Groceries', 'Clothing', 'Footwear', 'Accessories', 'Personal care', 'Medicines', 'Kitchenware', 'Appliances', 'Furniture', 'Home decor', 'Cleaning supplies', 'Books', 'Toys', 'Sports & fitness', 'Jewellery', 'Software & apps', 'Tools & hardware', 'Gifts'];
export const prodCatIcon = (l: (k: string) => any[], v: any) => l(PRODCAT_KEY).find((c: any) => String(c.name || '').trim().toLowerCase() === String(v || '').trim().toLowerCase())?.icon || '';
const PRODUCT_CAT_F = (create = false) => f('pcatg', 'Product category', '🛍️', 'chips', {
  from: [[PRODCAT_KEY, 'name']], opt: true, filter: true, noCreate: true, ph: 'Search product categories',
  ...(create ? { createAs: [[PRODCAT_KEY, 'a product category']] } : {}),
  sl: (category) => String(category.gstRate ?? '') === '' ? '' : `${category.gstRate}% GST`,
});
/** 💧 250 → "250 ml", 1500 → "1.5 L". */
export const fmtWater = (ml: number) => (!ml ? '—' : ml >= 1000 ? `${Math.round(ml / 100) / 10} L` : `${Math.round(ml)} ml`);
export const WATER_GOAL = 3000; // ml a day, until you set your own
// worked out, not asked: whether an exercise or yoga pose is in the workout plan (the green ✓), to filter by
const IN_PLAN_F = f('inPlan', 'In your workout plan?', '📅', 'checkbox', { derive: (r, l) => !!l?.('wp').some((x: any) => String(x.ex ?? '').trim().toLowerCase() === String(r.name ?? '').trim().toLowerCase()), yn: ['✓ In your plan', 'Not in your plan'], noCol: true, noShow: true, filter: true });
export const EX_TYPES = ['Physical exercise', 'Yoga', 'Other'];
export const WORKOUT_PHASES = ['Warm-up', 'Workout', 'Stretching'];
export const YOGA_TYPES = ['Standing', 'Seated', 'Balancing', 'Forward bend', 'Backbend', 'Twist', 'Inversion', 'Lying down', 'Restorative', 'Breathing (pranayama)', 'Meditation', 'Flow (e.g. Sun salutation)'];
/** 🗒️ The Details a new physical exercise starts with: fill in what applies, delete the rest. */
export const EXER_NOTES = '🎯 How to do it:\n1. \n2. \n3. \n\n✅ Tips:\n- \n\n⚠️ Common mistakes:\n- ';
const VIA_F = f('via', 'Via', '🧰', 'select', { o: VIA, none: '—', opt: true, filter: true, inline: true });
// 🏋️ with equipment: which, picked from your budget items (e.g. Dumbbells, Yoga mat)
const EQUIP_F = f('equip', 'Which equipment', '🏋️', 'links', { opt: true, showWhen: ['via', ['Equipment']], ph: 'Search your budget items, e.g. Dumbbells', links: [['bud', 'name', '🎯 Budget item', 'photo']] });
export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Legs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core / Abs', 'Full body', 'Upper body', 'Lower body', 'Push', 'Pull', 'Cardio', 'Mobility / Stretching', 'Rest'];
// a workout exercise's sets and reps per set
const SETS_F = f('sets', 'Sets', '🔁', 'number', { opt: true, ph: 'e.g. 3' });
const REPS_F = f('reps', 'Reps', '🔢', 'number', { opt: true, ph: 'Per set, e.g. 12' });
// the least time a habit / ideal activity is worth doing for, e.g. "at least 15 minutes"
const MIN_DUR_F = f('minDur', 'Minimum duration', '⏳', 'number', { opt: true, ph: 'Minutes, e.g. 15', fmt: fmtMins });
// what a task is about: people, anything in Lists, jobs, clients, businesses and documents (pick several, or type your own)
const RELATED_F = f('rel', 'Related to', '🔗', 'chips', {
  opt: true, ph: 'Search people, books, budgets, documents…',
  from: [
    ['con', 'name', '👤 Contact'], ['bk', 'title', '📖 Book'], ['mv', 'title', '🎬 Movie'], ['mus', 'title', '🎵 Music'], ['word', 'word', '🔤 Word'],
    ['dcm', 'title', '📽️ Documentary'], ['crs', 'title', '🎓 Course'], ['video', 'title', '▶️ Video'], ['pod', 'title', '🎙️ Podcast'], ['blog', 'title', '📰 Blog'], ['wser', 'title', '📺 Web series'],
    ['sw', 'name', '💻 Software'], ['sk', 'title', '🛠️ Skill'], ['pw', 'site', '🔑 Password'], ['idea', 'title', '💡 Idea'], ['ven', 'name', '🏪 Vendor'],
    ['wk', 'company', '💼 Job'], ['frl', 'client', '🤝 Client'], ['biz', 'name', '🏢 Business'], ['cdoc', 'title', '📄 Document'], ['bud', 'name', '🎯 Budget'],
  ],
  // your ID documents by name (never their numbers)
  o: ['Aadhaar Card', 'PAN Card', 'Voter ID', 'Birth Certificate', 'Driving Licence', 'Passport', 'Marksheets'], oHint: '🗂️ ID document',
});
// a task or habit handed to someone in Contacts (their contact pop-up lists it)
// a contact (Relationships) by id, or a vendor as "ven:<id>"
// 🤝 one or more people (or vendors, apps, devices); older rows hold just one
const DELEG_F = f('deleg', 'Delegate to', '🤝', 'ref', { ref: 'con', rl: (r) => r.name, rimg: 'photo', none: '— (me)', opt: true, search: true, many: true,
  refExtra: (l) => delegExtras(l) });
const roleDelegates = (list: (k: string) => any[]): [string, string][] => list('role')
  .filter(role => role.name && !role.arch)
  .map(role => [`role:${role.id}`, `🧑‍💼 ${role.name}`]);

const GOAL_TODO_DELEG_F: Field = {
  ...DELEG_F, refsFirst: true, ph: 'Search contacts, designations, vendors, apps or devices',
  refExtra: list => [...roleDelegates(list), ...delegExtras(list)],
};
/** Treat legacy “Myself” and the profile contact as the same assignee. */
export function assignmentIds(list: (k: string) => any[], values: unknown): string[] {
  const selfIds = list('con').filter((contact) => contact.self).map((contact) => String(contact.id));
  const self = selfIds[0] ?? 'me';
  return [...new Set(delegIds(values).map((id) => id === 'me' || selfIds.includes(id) ? self : id))];
}

export const ASSIGNED_TO: Field = {
  ...DELEG_F, l: 'Assigned to', opt: false, refsFirst: true, refIds: assignmentIds, ph: 'Search contacts, roles, vendors, apps or devices',
  refExtra: (list) => [
    ['me', '👤 Myself'],
    ...roleDelegates(list),
    ...delegExtras(list),
  ],
};
/** Besides contacts, a task can go to 🏪 a vendor, 💻 an app or AI tool (Software), or 📦 a device you own (a budget item that's goods). */
export const delegExtras = (l: (k: string) => any[]): [string, string][] => [
  ...l('ven').map((v: any) => [`ven:${v.id}`, `🏪 ${v.name}`] as [string, string]),
  ...l('sw').filter((x: any) => x.name).map((x: any) => [`sw:${x.id}`, `💻 ${x.name}`] as [string, string]),
  ...l('bud').filter((x: any) => x.name && !x.arch && x.kind !== 'Service').map((x: any) => [`bud:${x.id}`, `📦 ${x.name}`] as [string, string]),
];
/** Who a task / habit / sub-activity is delegated to: a contact's name, or 🏪 a vendor's, 💻 an app's or 📦 a device's ('' when nobody). */
export function delegName(list: (k: string) => any[], v: any): string {
  if (Array.isArray(v)) return assignmentIds(list, v).map((x) => delegName(list, x)).filter(Boolean).join(', ');
  if (!v) return '';
  const s = String(v);
  if (s === 'me') return 'Me';
  if (s.startsWith('role:')) {
    const role = list('role').find((row) => `role:${row.id}` === s);
    return role?.name ? `🧑‍💼 ${role.name}` : '';
  }
  if (s.startsWith('ven:')) { const x = list('ven').find((y: any) => `ven:${y.id}` === s); return x ? `🏪 ${x.name}` : ''; }
  // 🤖 an app or AI tool (Software), or a device you own (a budget item, e.g. a robot vacuum or a smart speaker)
  if (s.startsWith('sw:')) { const x = list('sw').find((y: any) => `sw:${y.id}` === s); return x ? `💻 ${x.name}` : ''; }
  if (s.startsWith('bud:')) { const x = list('bud').find((y: any) => `bud:${y.id}` === s); return x ? `📦 ${x.name}` : ''; }
  return list('con').find((c: any) => String(c.id) === s)?.name || '';
}
// link a current-schedule activity or habit to an ideal-schedule activity: times are copied in, category and photo follow it
// (`lock` adds more, e.g. a current-schedule activity also takes its name; `times` shows the ideal times in its label)
const IDEAL_F = (lock: string[] = [], times = true) => f('ideal', 'From ideal schedule', '✨', 'ref', {
  ref: 'schi', none: '— Not linked —', rl: (r) => `${r.title}${times && r.from ? ` · ${r.from}${r.to ? '–' + r.to : ''}` : ''}`, rimg: 'photo',
  pull: { fill: ['from', 'to', 'plc'], lock: [...lock, 'cat', 'photo'] }, noCol: true,
});
// schedules can also hold a one-off activity ("Once", on its Starts on date), e.g. a task time-blocked into the day
const SCH_REPEAT_F: Field[] = REPEAT_F.map((x) => (x.n === 'rec' ? { ...x, o: ['Once', ...REPEAT] } : x.n === 'days' ? { ...x, hideWhen: ['rec', ['Once', 'Daily', 'Monthly', 'Quarterly', 'Yearly', 'Every 5 years']] as [string, string[]] } : x));
// the alarm sounds (Settings › Reminders has the default; the ids are in components/Reminders.tsx)
export const ALARM_SOUND_NAMES: [string, string][] = [['siren', 'Siren (very loud)'], ['buzzer', 'Buzzer (very loud)'], ['beeps', 'Rapid beeps (loud)'], ['klaxon', 'Fire bell (loud)'], ['pop', 'Pop'], ['chime', 'Chime (calm)'], ['marimba', 'Marimba (calm)'], ['soft', 'Soft pulse (calm)']];
// an activity's reminder sound; blank = the default from Settings
const SOUND_F = f('sound', 'Reminder sound', '🔊', 'select', { o: ALARM_SOUND_NAMES.map(([, l]) => l), none: 'Default (Settings)', opt: true, noCol: true });
/** 🛒 Budget items filed under Diet (by category or life area, sub-categories too): offered as ingredients in the food logger. */
export const dietBudgetItems = (l: (k: string) => any[]): string[] => {
  const diet = (v: any) => String(v || '').split(SUB_SEP)[0].trim().toLowerCase() === 'diet';
  return [...new Set(l('bud').filter((b: any) => !b.arch && (diet(b.cat) || diet(b.area)) && String(b.name || '').trim()).map((b: any) => String(b.name).trim()))];
};
const contactPhoneLabel = (r: any) => {
  const phone = String(r.phone || r.contact || r.mobile || '').trim();
  if (!phone) return '';
  const cc = String(r.cc || '').trim();
  return `(${phone.startsWith('+') ? phone : [cc, phone].filter(Boolean).join(' ')})`;
};
const peopleLoggerContactDetails = (contact: any, list: (k: string) => any[]) => {
  const organizations = ([] as string[]).concat(contact.org || []).flatMap((link) => {
    const [collection, id] = String(link).split('@')[0].split(':');
    if (collection !== 'ven' || !id) return [];
    const name = list('ven').find((row) => String(row.id) === id)?.name;
    return name ? [name] : [];
  });
  return [contactPhoneLabel(contact), ...new Set(organizations.map((name) => `(${name})`))].filter(Boolean).join(' ');
};
/** 🔁 Same steps as: another activity of the same schedule whose Sub steps this one follows (its own Sub is then hidden). */
const STEPS_F = (k: string) => f('stepsOf', 'Same steps as', '🔁', 'ref', { ref: k, rl: (r) => `${r.title || 'Untitled'}${r.from ? ` (${r.from})` : ''}`, none: '— (its own steps)', opt: true, noCol: true, search: true });
const withSteps = (k: string) => (x: Field): Field[] => (x.n === 'sub' ? [STEPS_F(k), { ...x, hideWhen: ['stepsOf', ['*']] }] : [x]);
/** A 📍 Place pick's name: the place's title, or for a room ("room:<id>") the room and the place it's in. */
/** A row's places: a schedule activity can be at several (a list), other rows at one. */
export const placesOf = (v: any): string[] => ([] as any[]).concat(v ?? []).map((x) => String(x ?? '')).filter(Boolean);
export const placeTitle = (l: (k: string) => any[], v: any): string => {
  if (Array.isArray(v)) return v.map((x) => placeTitle(l, x)).filter(Boolean).join(', ');
  const id = String(v ?? '');
  if (!id) return '';
  if (id.startsWith('bldg:')) { const b = l('bldg').find((x: any) => `bldg:${x.id}` === id); return b?.name ? `🏢 ${b.name}` : ''; }
  if (id.startsWith('sect:')) { const x = l('sect').find((y: any) => `sect:${y.id}` === id); return x ? `🏘️ ${x.name || 'Locality'}` : ''; }
  if (id.startsWith('room:')) { const r = l('room').find((x: any) => `room:${x.id}` === id); if (!r) return ''; const p = l('plc').find((x: any) => String(x.id) === String(r.plc)); return `🛏️ ${r.name || 'Room'}${p?.title ? ` · ${p.title}` : ''}`; }
  return String(l('plc').find((x: any) => String(x.id) === id)?.title || '');
};
// 🛏️ the rooms of your places, offered in a "Related to place" pick as "room:<id>"
const ROOM_OPTS = (l: (k: string) => any[]): [string, string][] => l('room').map((r: any) => [`room:${r.id}`, `🛏️ ${r.name || 'Room'}${l('plc').find((p: any) => String(p.id) === String(r.plc))?.title ? ` · ${l('plc').find((p: any) => String(p.id) === String(r.plc)).title}` : ''}`]);
// 🏘️ your sectors / localities (Lists › Places), offered in a to-do's or goal's 📍 Place at as "sect:<id>"
const SECT_OPTS = (l: (k: string) => any[]): [string, string][] => l('sect').filter((x: any) => x.name).map((x: any) => [`sect:${x.id}`, `🏘️ ${x.name}`]);
/** 🏪 Money In › Received from can be an organization / vendor too: saved as `ven:<id>` beside the contacts. */
export const VEN_FROM_OPTS = (l: (k: string) => any[]): [string, string][] => l('ven').filter((v: any) => !v.arch && v.name).map((v: any) => [`ven:${v.id}`, `🏪 ${v.name}`]);
/** Who money in came from, by name: the contact, or the organization / vendor (`ven:<id>`); '' when no one is set. */
export const receivedFromName = (l: (k: string) => any[], v: any): string => {
  const s = String(v ?? '');
  if (!s) return '';
  if (s.startsWith('ven:')) return l('ven').find((x: any) => String(x.id) === s.slice(4))?.name || '';
  return l('con').find((x: any) => String(x.id) === s)?.name || '';
};
// 🔖 a calendar event's status
export const EV_STATUS = ['Scheduled', 'Done', 'Missed'];
export const EV_STATUS_IC: Record<string, string> = { Scheduled: '🗓️', Done: '✅', Missed: '❌' };
const PLACE_AT_OPTS = (l: (k: string) => any[]): [string, string][] => [
  ...ROOM_OPTS(l),
  ...SECT_OPTS(l),
  ...l('bldg').filter((b: any) => b.name).map((b: any): [string, string] => [`bldg:${b.id}`, `🏢 ${b.name}`]),
];
// 🛏️ which room of your places it was for (Places › Rooms), from before rooms were offered in the place pick
// not asked any more: rooms are picked in the 📍 Place field (as "room:<id>"); rows linked before keep theirs
const ROOM_F: Field = f('room', 'Room', '🛏️', 'ref', { ref: 'room', rl: (r) => r.name, rimg: 'photo', none: '—', opt: true, search: true, noCol: true, hide: true });
// 🧩 an activity's name: pick one from Lists › Activity list (linked by name: its category, photo, notes and more come
// with it), or type a new one to create it
const ACT_NAMES = (l: (k: string) => any[]) => activities(actLists(l)).map((a) => a.name);
// 🥦 healthy or unhealthy: asked when adding a dish and when logging a meal (Food logger)
const HEALTH_F = f('health', 'Healthy or unhealthy?', '🥦', 'select', { o: ['🟢 Healthy', '🔴 Unhealthy'], pills: true, filter: true });
export const ACTIVITY_USING = f('uses', 'Using', '🧰', 'links', { opt: true, links: [['sw', 'name', '💻 Software', 'photo'], ['bud', 'name', '💰 Budget', 'photo']], ph: 'Search your software and budget items' });
const SCHEDULE_ASSIGNED_TO: Field = {
  ...ASSIGNED_TO,
  addNewOptions: [
    { ref: 'con', noun: 'contact', defaults: { side: 'Personal' } },
    { ref: 'ven', noun: 'organization', defaults: { share: 'Personal', orgType: 'N/A' } },
  ],
};
const SCH_MORE_INFO_F: Field = f('moreInfo', 'More info', 'ℹ️', 'text', { opt: true, para: true, noShow: true, ph: 'Anything extra about this activity on this schedule…' });
const SCH_F: Field[] = [f('title', 'Activity', '🗓️', 'combo', { opts: ACT_NAMES, oHint: '🧩 Activity list', from: [], create: 'activity', ph: 'Pick from your Activity list, or type a new one' }), ...SCH_REPEAT_F, f('from', 'Start time', '🕘', 'time'), f('to', 'End time', '🕔', 'time'), TOD_F('from'), f('cat', 'Category', '🧩', 'select', { vic: PROD_VIC, opts: PROD_OPTS }), WCAT_F, f('plc', 'Places', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, many: true, search: true, addNew: 'place', refExtra: ROOM_OPTS }), ROOM_F, SCHEDULE_ASSIGNED_TO, SOUND_F, ACTIVITY_USING, f('why', 'Why', '💭', 'text', { opt: true, ph: 'To… e.g. start the day early' }), f('sub', 'Sub', '☑️', 'checklist', { opt: true, reset: true, miss: true, budLink: true, subCat: true, subWhy: true }), f('notes', 'Notes', '🗒️'), SCH_MORE_INFO_F];

const DOC_FILES = (scan?: Field['scan']): Field[] => [
  f('frontPhoto', 'Front photo', '🖼️', 'file', { opt: true, fileKind: 'image', scan }),
  f('backPhoto', 'Back photo', '🖼️', 'file', { opt: true, fileKind: 'image', scan }),
  f('docPdf', 'PDF', '📄', 'file', { opt: true, fileKind: 'pdf', scan }),
  // Keep the old slot intact so existing uploads can still be previewed, replaced or removed.
  f('docImage', 'Photo / image', '🖼️', 'file', { opt: true, fileKind: 'image', scan }),
  f('att', 'Other / previously uploaded attachment', '📎', 'file', { opt: true, scan }),
];

/** 🔗 Where the original / a scan lives online (Google Drive, Dropbox, a government portal…). One link on every document. */
const DOC_LINK_F = f('url', 'Document link', '🔗', 'text', { opt: true, web: true, ph: 'https://drive.google.com/…' });

/** 🏘️ A sector / locality as it's shown everywhere: "Sector 24 (Gurugram)" */
export const sectLabel = (r: any) => `${r?.name || ''}${r?.city ? ` (${r.city})` : ''}`;
/** 🌍 City, state and country of a place: typed, or filled from Google once its address / location is saved; suggested from every Places list */
/** 🧭 Visit status of a place, in every Places tab */
export const VISIT_STATUS = ['Want to visit', 'Visited', 'NA'];
// 📒 Place logger: why you went somewhere (past answers are suggested too)
export const PLOG_WHY = ['Work', 'Meeting', 'Shopping', 'Eating out', 'Leisure', 'Visiting someone', 'Errand', 'Health', 'Workout', 'Study', 'Travel', 'Event'];
/** 📒 Every Places tab a visit can be to, and organizations / vendors with a physical space: [list, its name field, label]. */
export const PLOG_KINDS: [string, string, string][] = [['plc', 'title', '📍 Place'], ['bldg', 'name', '🏢 Office building'], ['soc', 'name', '🏡 Residential'], ['hotel', 'name', '🏨 Hotel'], ['banq', 'name', '🎉 Banquet hall / resort'], ['pg', 'name', '🛏️ Co-living / PG'], ['school', 'name', '🏫 School'], ['mall', 'name', '🛍️ Mall'], ['metro', 'name', '🚇 Metro station'], ['chowk', 'name', '🚦 Chowk'], ['cowork', 'name', '💻 Co-working space'], ['sect', 'name', '🏘️ Sector / locality'], ['ven', 'name', '🏪 Organization / vendor']];
const PLOG_FROM: [string, string, string][] = [...PLOG_KINDS, ['plog', 'place', '📒 Logged before']];
const PLACE_KS = ['plc', 'sect', 'road', 'bldg', 'soc', 'hotel', 'banq', 'pg', 'school', 'mall', 'metro', 'chowk', 'cowork'];
const REGION = (n: 'city' | 'state' | 'country') => f(n, n === 'city' ? 'City' : n === 'state' ? 'State' : 'Country', n === 'city' ? '🏙️' : n === 'state' ? '🗺️' : '🌍', 'combo', { opt: true, filter: true, from: PLACE_KS.map((k) => [k, n] as [string, string]), ph: n === 'city' ? 'e.g. Gurugram' : n === 'state' ? 'e.g. Haryana' : 'e.g. India' });
const PIN_F = () => f('pin', 'PIN code', '📮', 'text', { opt: true, filter: true, ph: 'e.g. 122002' });

/** ❓ Is this place a lead, customer, or vendor (for you)? */
const IS_IT_F = () => f('isit', 'Is it?', '❓', 'multi', { o: ['Lead', 'Customer', 'Vendor', 'Competitor'], opt: true, filter: true });
/** 💹 The economic class of a place's people / area */
export const ECON_CLASSES = ['Upper class', 'Upper-middle class', 'Middle class', 'Lower-middle class', 'Lower class'];
// several can apply (a sector with both upper and middle class homes)
const ECON_F = () => f('eclass', 'Economic class', '💹', 'multi', { o: ECON_CLASSES, opt: true, filter: true });
// 🏗️ who built it: a real estate developer, from Lists › Organization (a new name adds it there)
/**
 * 🚧 Project status of an office building, residence or hotel: where it is from plan to possession (and after), in
 * groups. Saved as "Group › Status", e.g. "Selling and construction › Under Construction / Ongoing".
 */
export const PROJECT_STATUS = [
  // announced or conceptual · approvals pending, EOIs may be open · approvals in hand and registered with RERA (India)
  { g: 'Pre-development', o: ['Proposed / Planned', 'Pre-Launch', 'Approved / RERA Registered'] },
  // sales open · building · finishing work · paused (funding, legal, approvals) · past the committed possession date
  { g: 'Selling and construction', o: ['New Launch / Launched', 'Under Construction / Ongoing', 'Nearing Completion / Near Possession', 'Stalled / On Hold', 'Delayed'] },
  // all inventory sold, whatever the stage
  { g: 'Completion', o: ['Completed', 'Ready to Move / Ready for Possession', 'Sold Out'] },
  // sold by owners, not the developer · scrapped · in legal disputes
  { g: 'Other', o: ['Resale', 'Cancelled / Abandoned', 'Under Litigation'] },
];
const PSTAT_F = () => f('pstat', 'Status', '🚧', 'select', { o: PROJECT_STATUS, none: '—', opt: true, filter: true });
const DEV_F = () => f('dev', 'Real estate developer', '🏗️', 'ref', { ref: 'ven', rl: (r) => r.name, rimg: 'logo', none: '—', opt: true, filter: true, search: true, addNew: 'organization' });
export const REGION_F = (pin = true): Field[] => [REGION('city'), REGION('state'), REGION('country'), ...(pin ? [PIN_F()] : [])];
/** 📍 Where a place is (hotels, co-living / PG, schools): address, Google Maps location, sector / locality and road */
const WHERE_F = (): Field[] => [
  // 📍 one Address box (search it, or paste a Google Maps link): an older Google Maps location still counts for distance
  f('addr', 'Address', '📍', 'text', { opt: true, maps: true, ph: 'Search an address or paste a Google Maps link' }),
  ...REGION_F(),
  f('sect', 'In sector / locality', '🏘️', 'ref', { ref: 'sect', rl: sectLabel, rimg: 'photo', none: '—', opt: true, filter: true, search: true, addNew: 'sector' }),
  f('road', 'On road', '🛣️', 'ref', { ref: 'road', rl: (r) => [r.name, r.city].filter(Boolean).join(', '), rimg: 'photo', none: '—', opt: true, filter: true, search: true, addNew: 'road' }),
];
const WHERE = ['addr', 'city', 'state', 'country', 'pin', 'sect', 'road'];

/** 🏡 A residential's type: apartments split by height */
export const RES_TYPES: any[] = ['Single-family detached homes', 'Townhomes', { g: 'Apartment / Condo', o: ['Low-rise apartment', 'Mid-rise apartment', 'High-rise apartment'] }, 'Duplex / Triplex / Quadplex', 'Township'];


/**
 * 🕘 When a place is open: its working days, and one opening–closing time for them all, or (ticked) each day's own.
 */
const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WORK_HOURS_F = (): Field[] => [
  f('wdays', 'Working days', '📅', 'multi', { o: WEEK_DAYS, opt: true, filter: true }),
  f('diffHours', 'Different timings on different days?', '🔀', 'checkbox', { noCol: true }),
  f('tOpen', 'Opens at', '🕘', 'time', { opt: true, hideWhen: ['diffHours', ['on']] }),
  f('tClose', 'Closes at', '🕖', 'time', { opt: true, hideWhen: ['diffHours', ['on']] }),
  ...WEEK_DAYS.map((d) => f(`h${d.slice(0, 3)}`, `${d} timings`, '🕘', 'text', { opt: true, noCol: true, showWhen: ['diffHours', ['on']], ph: 'e.g. 09:00–19:00 (blank: closed)' })),
];
const WORK_HOURS = ['wdays', 'diffHours', 'tOpen', 'tClose', ...WEEK_DAYS.map((d) => `h${d.slice(0, 3)}`)];

/** 😊 Moods, best first (the order the charts and averages use), and the feelings to pick from. */
export const MOODS = ['😄 Great', '🙂 Good', '😐 Okay', '😔 Bad', '😢 Terrible'];
// 🌊 Lists › Feelings, mood & urges › Urges: the urges it starts with (any other can be typed)
export const URGES = ['🍺 Alcohol', '🚬 Smoking', '🔞 Masturbation', '📺 Watch TV', '📱 Phone scrolling', '🎮 Gaming', '🍔 Junk food', '🍬 Sugar', '☕ Caffeine', '🛍️ Shopping', '😴 Oversleep'];
export const URGE_OUTCOMES = ['💪 Resisted', '⏳ Delayed', '🫠 Gave in'];
export const FEELING_GROUPS: [string, string[]][] = [
  ['🌞 Pleasant', ['😊 Happy', '🤩 Excited', '🙏 Grateful', '🦁 Proud', '🥰 Loved', '💪 Motivated', '🌱 Hopeful', '😎 Confident']],
  ['🌿 Calm', ['😌 Calm', '🛋️ Relaxed', '🧘 Peaceful', '🤔 Thoughtful']],
  ['🌧️ Low', ['😴 Tired', '🥱 Bored', '😢 Sad', '🥺 Lonely', '😞 Disappointed', '😔 Guilty']],
  ['⚡ Tense', ['😰 Anxious', '😫 Stressed', '😠 Angry', '😤 Frustrated', '🤯 Overwhelmed', '😨 Scared']],
];
export const FEELINGS = FEELING_GROUPS.flatMap(([, xs]) => xs);

/** ✅ Ready?: this category / area is sorted (organised, nothing left to settle); on finance categories and areas, filterable. */
const READY_CAT_F = () => f('ready', 'Ready? (sorted)', '✅', 'checkbox', { yn: ['Sorted', 'Not sorted yet'], filter: true });
/** 🔗 Link with (asked when adding a category or area): the twin list's ones that aren't linked yet; picking one takes its name. */
const LINK_F = (other: string, own: string, label: string, mainOnly?: boolean) => f('link', 'Link with', '🔗', 'select', {
  opts: (l) => { const key = (v: any) => String(v ?? '').trim().toLowerCase(); const mine = new Set(l(own).filter((c: any) => !mainOnly || !c.parent).map((c: any) => key(c.name))); return l(other).filter((c: any) => c.name && (!mainOnly || !c.parent) && !mine.has(key(c.name))).map((c: any) => String(c.name)).filter((n: string, i: number, a: string[]) => a.indexOf(n) === i); },
  none: `— (none: a new one, not linked to ${label})`, opt: true, noCol: true, noShow: true, setsName: true, addOnly: true,
});
/** 🔗 Link with an industry / area (asked when adding): picks one of the twin list(s) and copies its name, so the same name links them. */
const LINK_TWIN_F = (sources: string[], own: string, label: string) => f('linkTwin', 'Link with', '🔗', 'select', {
  opts: (l) => {
    const key = (v: any) => String(v ?? '').trim().toLowerCase();
    const mine = new Set(l(own).filter((c: any) => !c.parent).map((c: any) => key(c.name)));
    return sources.flatMap((k) => l(k)).filter((c: any) => c.name && !c.parent && !mine.has(key(c.name))).map((c: any) => String(c.name)).filter((n: string, i: number, a: string[]) => a.findIndex((x) => key(x) === key(n)) === i);
  },
  none: `— (none: not linked to ${label})`, opt: true, noCol: true, noShow: true, setsName: true, addOnly: true,
});

export const C: Record<string, Collection> = {
  /* ---------- Finance ---------- */
  exp: {
    f: [
      // asked first: what it's related to, then its name
      // what it's for: personal, shared with others (split), or work — a business's (Work › Business, e.g. Owala's Kitchen),
      // which shows in that business's tab and uses its categories
      // 🏠 Household: for the home and family (groceries, rent, bills), on the personal side like Personal
      f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Household', 'Group', 'Work'], filter: true }),
      { ...BIZ_F, l: 'Which business', showWhen: ['share', ['Work']], filter: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
      // 🧩 the business area it was for (else its budget item's)
      { ...WCAT_F, showWhen: ['share', ['Work']] as [string, string[]] },
      // a budget item or a dish (Diet › Dishes) picked here links the expense to it (its photo shows with the name)
      // and past expenses' names not in the budget (a name in both shows once, as the budget)
      f('desc', 'Name', '📝', 'combo', {
        from: [['bud', 'name', '🎯 Budget'], ['dish', 'name', '🍲 Dish'], ['crs', 'title', '🎓 Course'], ['cdoc', 'title', '📄 Document'], ['exp', 'desc', '🧾 Past expense']],
        sl: (r, source) => {
          if (source === 'cdoc') return ['📄 Document', r.by, r.issue].filter(Boolean).join(' · ');
          if (source === 'crs') return `🎓 Course${r.plat ? ` · ${r.plat}` : ''}`;
          if (source === 'exp') return `🧾 Past expense${r.cat ? ` · ${r.cat}` : ''}`;
          return r.cat || r.cuisine;
        },
        ph: 'Search budgets, dishes, courses, documents and past expenses, or type a name',
      }),
      f('dish', 'Dish', '🍲', 'ref', { ref: 'dish', rl: (r) => r.name, none: '—', hide: true, noCol: true, noShow: true }),
      // 🎓 a paid course (Study › Courses) named here: linked, like a dish (its cover shows with the name; the course shows what it cost)
      f('crs', 'Course', '🎓', 'ref', { ref: 'crs', rl: (r) => r.title, none: '—', hide: true, noCol: true, noShow: true }),
      f('doc', 'Document', '📄', 'ref', { ref: 'cdoc', rl: (r) => r.title, none: '—', hide: true, noCol: true, noShow: true }),
      f('itemCondition', 'Bought new or second-hand?', '🛍️', 'select', { o: ['New', 'Second-hand'], none: '—', opt: true, filter: true }),
      f('date', 'Date', '📅', 'date', { yesterday: true }), f('time', 'Time', '🕒', 'time', { now: true, unsure: 'Not sure', unsureFirst: true }),
      // work expenses use the business categories (Settings › Business)
      f('cat', 'Category', '🏷️', 'select', { ...FIN_CAT_SEL, alt: bizCats(['share', ['Work', 'Both']]), formOpts: (l, values) => {
        const share = String(values.get('share') || 'Personal'), scopes = selectedBizScopes(values);
        return catOptions(share === 'Work' ? bizCatList(l, scopes) : share === 'Both' ? bothCats(l, scopes) : l(FIN_CATS_KEY));
      } }),
      PRODUCT_CAT_F(true),
      // 🔧 Repairs & Maintenance: servicing, AMCs and spare parts kept apart from buying the equipment (CapEx), so the
      // month's running cost of keeping things working is clear (Money Out › Analytics)
      f('rm', 'Repairs & Maintenance (R&M)?', '🔧', 'checkbox', { yn: ['R&M', 'Not R&M'], filter: true, noCol: true }),
      f('rmType', 'R&M type', '🛠️', 'select', { noCol: true, o: ['Servicing', 'AMC (Annual Maintenance Contract)', 'Spare parts', 'Repair', 'Other'], none: '—', opt: true, filter: true, showWhen: ['rm', ['on']] }),
      f('rmFor', 'For which equipment / asset', '⚙️', 'ref', { ref: 'bud', rl: (r) => r.name, rimg: 'photo', none: '—', opt: true, search: true, filter: true, showWhen: ['rm', ['on']] }),
      f('qty', 'Qty', '🔢', 'number', { opt: true }), f('unit', 'Amount per qty', '💲', 'number', { m: true, opt: true }), f('amt', 'Total amount', '💵', 'number', { m: true, positive: true, mul: ['qty', 'unit'] }),
      f('gstInclusive', 'Amount includes GST', '', 'checkbox', { noCol: true, noShow: true }),
      f('gstRate', 'Indian GST rate (%)', '', 'select', { o: GST_RATES, none: 'Auto / unknown', opt: true, noCol: true, noShow: true }),
      f('budgetLink', 'Budget link', '🎯', 'select', { o: ['Linked with budget', 'Not linked with budget'], filter: true, hide: true, derive: (r, list) => {
        const budgets = list ? list('bud') : [];
        const explicit = r.bud !== undefined && r.bud !== '' && budgets.some((b) => String(b.id) === String(r.bud));
        const byName = budgets.some((b) => String(b.name || '').trim() && String(b.name || '').trim().toLowerCase() === String(r.desc || '').trim().toLowerCase());
        return explicit || byName ? 'Linked with budget' : 'Not linked with budget';
      } }),
      f('pay', 'Payment method', '💳', 'select', { o: PAY_METHODS }),
      // Non-cash expenses you paid need an account or a contact who owns the account.
      f('bank', 'Bank account', '🏦', 'ref', { ref: 'bank', rimg: 'logo', rl: (r) => `${r.bank} ${r.acc ? '••' + String(r.acc).slice(-4) : ''}`.trim(), none: 'Select…', refExtra: [[OTHER_EXPENSE_BANK, 'Other']], filter: true, hideWhen: ['pay', ['Cash']], needWhen: (fd) => fd.get('pay') !== 'Cash' && fd.get('payer') !== 'Someone else paid' }),
      f('bankContact', 'Whose bank account?', '👤', 'ref', {
        ref: 'con', rl: (r) => [r.name, contactPhoneLabel(r)].filter(Boolean).join(' '), rimg: 'photo',
        search: true, none: 'Select a contact…', noCol: true,
        showWhen: ['bank', [OTHER_EXPENSE_BANK]], hideWhen: ['pay', ['Cash']],
        needWhen: (fd) => fd.get('pay') !== 'Cash' && fd.get('bank') === OTHER_EXPENSE_BANK,
      }),
      f('acct', 'Accounting head', '📒', 'select', { o: EXP_HEADS, none: ACCT_PH, opt: true, filter: true, workOnly: true }),
      f('with', 'Split with', '🧑‍🤝‍🧑', 'chips', { opt: true, from: [['con', 'name']], rl: (r: any) => [r.name, contactPhoneLabel(r)].filter(Boolean).join(' '), ph: 'Search contacts or type a name', showWhen: ['share', ['Group']] }),
      f('split', 'How to split', '➗', 'select', { o: ['Equally', 'My share is a set amount', 'I pay all'], showWhen: ['share', ['Group']], noCol: true }),
      f('mine', 'My share', '💵', 'number', { m: true, opt: true, showWhen: ['split', ['My share is a set amount']], noCol: true }),
      f('payer', 'Who paid?', '💳', 'select', { o: ['I paid', 'Someone else paid'], showWhen: ['share', ['Group']], noCol: true }),
      f('nw', 'Need or want?', '⚖️', 'select', { o: ['Need', 'Want'], none: '—', must: true, hideWhen: ['share', ['Work']] }),
      f('bud', 'Budget', '🎯', 'ref', { ref: 'bud', rl: (r) => r.name || r.cat, none: 'No budget', hide: true }),
      f('emiPaid', 'EMI instalments paid', '💳', 'number', { opt: true, blank: true, noCol: true, ph: 'For a linked Budget item with an EMI plan, e.g. 1' }),
      // who it was paid to: a vendor / shop or a contact, in one box (a contact's name links the expense to them, for their ledger)
      f('debt', 'Towards debt', '🤝', 'ref', { ref: 'debt', rl: (r) => r.name, linkIf: (r) => !r.direction || r.direction === 'Owed', none: '— (not a repayment)', opt: true, addNew: 'debt', addNewWith: { direction: 'Owed' }, noCol: true }),
      // 🏷️ the brand of what was bought (Colgate), and 🏪 whoever you paid: a shop or app (Blinkit, the local shop) or a person (a
      // contact); paying the brand itself (its own site or store) ticks "Paid the brand directly", which makes the brand who you paid
      f('brand', 'Brand', '🏷️', 'combo', { opt: true, ph: 'e.g. Colgate', from: [['ven', 'name', '🏪 Vendor'], ['exp', 'brand'], ['bud', 'brands']], logoFrom: ['ven', 'name', 'logo'], filter: true, create: 'brand', quiet: true }),
      f('direct', 'Paid the brand directly', '🏷️', 'checkbox', { mini: true }),
      f('merch', 'Paid to', '🏪', 'combo', { opt: true, hideWhen: ['direct', ['on']], ph: 'A shop, app or person, e.g. Blinkit, the local shop, Ravi', from: [['ven', 'name', '🏪 Vendor'], ...OWN_WORK, ['con', 'name', '👤 Contact', contactPhoneLabel], ['exp', 'merch']], logoFrom: ['ven', 'name', 'logo'], create: 'payee', createAs: [['con', '👤 a person (Contacts)'], ['ven', '🏪 a shop / business (Organization)']] }),
      f('tags', 'Tags', '🔖', 'tags', { opt: true, ph: 'e.g. trip, office' }),
      f('notes', 'Notes / description', '🗒️', 'text', { opt: true, ph: 'Add details about this expense' }),
      // set from "To" when it names a contact (kept for their ledger; not asked separately)
      f('con', 'Paid to / for', '👤', 'ref', { ref: 'con', rl: (r) => r.name, rimg: 'photo', none: 'No one', hide: true, noCol: true, noShow: true }),
      f('plc', 'Place', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: 'No place', refExtra: ROOM_OPTS }), ROOM_F,
      f('att', 'Attachment', '📎', 'file', { opt: true }),
    ],
    sort: 'date',
    // the add / edit form in three boxes: what it was, what it cost and who was paid, and the rest
    sections: [
      ['📝 Main', ['share', 'biz', 'wcat', 'desc', 'itemCondition', 'date', 'time', 'cat', 'pcatg', 'rm', 'rmType', 'rmFor', 'nw', 'tags']],
      ['💵 Qty & amount', ['qty', 'unit', 'amt', 'emiPaid', 'gstInclusive', 'gstRate', '__gstPreview', 'with', 'split', 'mine', 'payer', 'pay', 'bank', 'bankContact', 'acct', 'debt', 'merch', 'brand', 'direct']],
      ['🗂️ Other', ['plc', 'room', 'notes', 'att']],
    ],
  },
  // ↩️ money given back to a customer (Finance › Money Out): it comes off revenue and out of the bank, and isn't an expense
  rfd: { f: [...SIDE_F(), f('date', 'Date', '📅', 'date', { yesterday: true }), f('amt', 'Amount refunded', '💵', 'number', { m: true, positive: true }),
    f('con', 'Refunded to', '👤', 'ref', { ref: 'con', rl: (r) => [r.name, contactPhoneLabel(r)].filter(Boolean).join(' '), rimg: 'photo', search: true, none: 'No one', addNew: 'contact' }),
    f('sale', 'For sale', '🧾', 'ref', { ref: 'inc', rl: (r) => `${r.date || ''} · ${r.notes || r.type || 'Money in'} · ₹${r.amt || 0}`, linkIf: (r) => r.type === 'Earning', none: '—', opt: true, noCol: true }),
    f('pay', 'Payment method', '💳', 'select', { o: PAY_METHODS }),
    f('bank', 'Bank account', '🏦', 'ref', { ref: 'bank', rimg: 'logo', rl: (r) => `${r.bank} ${r.acc ? '••' + String(r.acc).slice(-4) : ''}`.trim(), none: 'Other', filter: true, hideWhen: ['pay', ['Cash']] }),
    f('notes', 'Reason / notes', '🗒️', 'text', { opt: true, ph: 'e.g. order cancelled, damaged item' })], sort: 'date' },
  // 🔁 your own money moved: bank to bank, or to / from cash in hand (lib/transfers); not money out, so in no total
  xfer: { f: [...SIDE_F(), f('date', 'Date', '📅', 'date', { yesterday: true }), f('amt', 'Amount', '💵', 'number', { m: true, positive: true }),
    f('from', 'From', '📤', 'ref', { ref: 'bank', rimg: 'logo', rl: (r) => `${r.bank} ${r.acc ? '••' + String(r.acc).slice(-4) : ''}`.trim(), refExtra: [['cash', '💵 Cash in hand']], none: '— Pick where it came from', filter: true }),
    f('to', 'To', '📥', 'ref', { ref: 'bank', rimg: 'logo', rl: (r) => `${r.bank} ${r.acc ? '••' + String(r.acc).slice(-4) : ''}`.trim(), refExtra: [['cash', '💵 Cash in hand']], none: '— Pick where it went', filter: true }),
    f('notes', 'Notes', '🗒️', 'text', { opt: true, ph: 'e.g. ATM withdrawal, moved to savings' })], sort: 'date' },
  inc: { f: [...SIDE_F(), f('date', 'Date', '📅', 'date', { yesterday: true }), f('type', 'Type', '🧩', 'select', { o: ['Bank loan', 'Debt', 'Earning', 'Freely', 'Investor (equity)', 'Refund'] }), f('amt', 'Amount', '💵', 'number', { m: true }), f('acct', 'Accounting head', '📒', 'select', { o: INC_HEADS, none: ACCT_PH, opt: true, filter: true, workOnly: true }), f('pay', 'Payment method', '💳', 'select', { o: PAY_METHODS }), f('bank', 'Bank account', '🏦', 'ref', { ref: 'bank', rimg: 'logo', rl: (r) => `${r.bank} ${r.acc ? '••' + String(r.acc).slice(-4) : ''}`.trim(), none: '—', opt: true, filter: true, hideWhen: ['pay', ['Cash']] }), f('con', 'Received from', '👤', 'ref', { ref: 'con', rl: (r) => [r.name, contactPhoneLabel(r)].filter(Boolean).join(' '), rimg: 'photo', search: true, none: 'No one', addNew: 'contact', refExtra: VEN_FROM_OPTS }), f('notes', 'Notes / description', '🗒️', 'text', { opt: true, ph: 'Add details about this money in' }),
    // 🔖 your own tags, as on Money Out (e.g. bonus, side gig)
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true, ph: 'e.g. bonus, side gig' }),
    // money you'll have to pay back (a loan): ticked, it's added to Finance › Debts as money you owe
    f('owe', 'Do I owe it?', '🤝', 'checkbox'), f('repay', 'Repays a loan I gave', '🤝', 'ref', { ref: 'debt', rl: (r) => r.name, linkIf: (r) => r.direction === 'Lent', none: '— (no)', opt: true, noCol: true })], sort: 'date' },
  sav: {
    f: [
      ...SIDE_F(),
      f('name', 'Saving for', '🎯'), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
      f('kind', 'Type', '🧩', 'select', { o: ['Emergency fund', 'Travel', 'Gadget', 'Education', 'Home', 'Vehicle', 'Wedding', 'Health', 'Retirement', 'Gift', 'Other'], none: 'Select…' }),
      f('target', 'Target amount', '🏁', 'number', { m: true }), f('saved', 'Saved so far', '💰', 'number', { m: true, opt: true }),
      f('by', 'Target date', '📅', 'date', { blank: true }),
      f('bank', 'Kept in', '🏦', 'ref', { ref: 'bank', rimg: 'logo', rl: (r) => `${r.bank} ${r.acc ? '••' + String(r.acc).slice(-4) : ''}`.trim(), none: '—', refExtra: [['cash', '💵 Cash']] }),
      f('status', 'Status', '🔖', 'select', { o: ['Saving', 'Paused', 'Reached'] }),
      f('notes', 'Notes', '🗒️'),
    ],
    sort: 'by', asc: true,
  },
  // 🔗 Link with: an existing one from the twin list (same name = linked: name, emoji, cover photo and sub-categories shared)
  pcat: { f: [f('name', 'Area', '🧭'), LINK_F('fcat', 'pcat', 'a finance category'), LINK_TWIN_F(['bnat'], 'pcat', 'an industry'), f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, fallbackIc: (_l, r) => r.icon || '🧭' }), f('icon', 'Icon', '😀', 'text', { opt: true, ph: 'An emoji, e.g. 💼' }), f('color', 'Chart color', '🎨', 'color', { opt: true }), READY_CAT_F()], sort: 'id', asc: true, unique: 'name' },
  // business expense / budget categories (Settings › Business); each category list can have a 🖼️ cover photo per category
  bcat: { f: [f('name', 'Category', '🏷️'), f('scope', 'Business or job', '🏢', 'ref', { ref: 'biz', rl: (r) => r.name, none: 'Shared with all businesses', opt: true, search: true, addOnly: true, noCol: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) }), LINK_F('wcat', 'bcat', 'a business area', true), f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, fallbackIc: (_l, r) => r.icon || '🏷️' }), f('icon', 'Icon', '😀', 'text', { opt: true, ph: 'An emoji, e.g. 📦' }), f('color', 'Chart color', '🎨', 'color', { opt: true }), f('subs', 'Sub-categories', '🗂️', 'chips', { opt: true, ph: 'Type and press Enter' }), READY_CAT_F()], sort: 'id', asc: true, unique: 'name', uniqueIn: 'scope' },
  // work categories for Todo, Habits, Schedule and Time Tracker (Settings › Business)
  wcat: { f: [f('name', 'Business area', '🧩'), { ...BIZ_F, l: 'Which business or job', many: true, opt: true, showWhen: undefined, refExtra: (l: any) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) }, f('con', 'Assigned to', '👥', 'ref', { ref: 'con', rl: (r: any) => r.name, rimg: 'photo', none: '—', opt: true, many: true, search: true }), { ...LINK_F('bcat', 'wcat', 'a business finance category', true), hideWhen: ['parent', ['*']] as [string, string[]] }, { ...LINK_TWIN_F(['bnat'], 'wcat', 'an industry'), hideWhen: ['parent', ['*']] as [string, string[]] }, f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, fallbackIc: (_l, r) => r.icon || '🏷️' }), f('icon', 'Icon', '😀', 'text', { opt: true, ph: 'An emoji, e.g. 🍳' }), f('color', 'Chart color', '🎨', 'color', { opt: true }), f('parent', 'Sub-category of', '↳', 'ref', { ref: 'wcat', rl: (r) => `${r.icon ? r.icon + ' ' : ''}${r.name}`, none: '— (a main area)', opt: true, noCol: true, noShow: true }), READY_CAT_F()], sort: 'id', asc: true, unique: 'name', uniqueIn: 'parent', noScope: true },
  rcat: { f: [f('name', 'Relationship category', '🤝'), f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, fallbackIc: (_l, r) => r.icon || '🏷️' }), f('icon', 'Icon', '😀', 'text', { opt: true, ph: 'An emoji, e.g. 👨‍👩‍👧' }), f('parent', 'Sub-category of', '↳', 'ref', { ref: 'rcat', rl: (r) => `${r.icon ? r.icon + ' ' : ''}${r.name}`, none: '— (a main area)', opt: true, noCol: true, noShow: true }), f('side', 'Personal or professional?', '🧭', 'select', { o: [...REL_SIDES], showWhen: ['parent', ['']], noCol: true, noShow: true })], sort: 'id', asc: true, unique: 'name', uniqueIn: 'parent', noScope: true }, // has its own Personal / Professional tabs
  fcat: { f: [f('name', 'Category', '🏷️'), LINK_F('pcat', 'fcat', 'an area'), f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, fallbackIc: (_l, r) => r.icon || '🏷️' }), f('icon', 'Icon', '😀', 'text', { opt: true, ph: 'An emoji, e.g. 🍔' }), f('color', 'Chart color', '🎨', 'color', { opt: true }), f('subs', 'Sub-categories', '🗂️', 'chips', { opt: true, ph: 'Type and press Enter' }), READY_CAT_F()], sort: 'id', asc: true, unique: 'name' },
  bud: {
    f: [
      // 🎨 variations share item details and keep their own variation, photo, colour, material and sizing.
      f('varOf', 'Variation of', '🎨', 'ref', { ref: 'bud', rl: (r) => r.name, none: '— (an item of its own)', opt: true, noCol: true, noShow: true, search: true, linkIf: (r) => !r.varOf, pull: { fill: [], lock: [], hide: true } }),
      f('varType', 'What varies?', '🎨', 'select', { o: ['Color', 'Material', 'Size'], none: 'Choose a variation type…', must: true, showWhen: ['varOf', ['*']], noCol: true, noShow: true }),
      f('varValue', 'Variation value', '🧩', 'text', { ph: 'e.g. Red, Cotton, Large', showWhen: ['varType', ['Color', 'Material', 'Size']], noCol: true, noShow: true }),
      // 👪 a child item of another, its parent (Car washing, Dashcam → Car): the parent's card adds up what's spent on it and its children
      f('relOf', 'Parent item', '👪', 'ref', { ref: 'bud', rl: (r) => r.name, none: '— (no parent item)', opt: true, noCol: true, noShow: true, search: true, filter: true, hideWhen: ['varOf', ['*']] }),
      // asked first: what it's related to (a work one belongs to a business, uses its categories and shows in its tab), then its name
      // Both: bought for personal use and for a business (shows in the Personal tab and in that business's)
      f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
      { ...BIZ_F, l: 'Which business or job', many: true, showWhen: ['share', ['Work', 'Both']],
        refExtra: (list) => list('wk').map((job) => [`wk:${job.id}`, jobLabel(job)]) },
      f('isHab', 'Make it a habit also?', '🎯', 'checkbox', { last: true }),
      f('activitySync', 'Is it an activity also?', '🧩', 'checkbox', { opt: true, noCol: true, noShow: true }),
      f('activityKey', 'Activity list entry', '🔗', 'ref', { ref: 'act', linkIf: () => false, search: true, opt: true, noCol: true, noShow: true,
        none: 'Search or use the Budget item’s name',
        refExtra: (list) => activities(actLists(list)).map((activity) => [activity.key, activity.name]) }),
      f('name', 'Name', '🎯', 'combo', { from: [['sw', 'name', '💻 Software'], ['bud', 'name', '🎯 Budget item']], logoFrom: ['sw', 'name', 'photo'], ph: 'Search software or budget items, or type a name' }),
      f('budgetType', 'Budget type', '🧾', 'select', { o: ['Expense', 'Investment', 'Saving', 'Giving (Donations)'], default: 'Expense', filter: true }),
      f('hi', 'Hindi name', '🇮🇳', 'text', { hide: true, noCol: true, noShow: true }),
      f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
      // only for an item tracked separately on each side (one used on both is simply Related to Both):
      // the same item bought for personal use and for a business (e.g. Phone recharge): name, photo, prices, goods / service,
      // material, colour and repeat stay the same in both; each keeps its own Related to, business, category, qty and stock
      f('twin', 'Same item as', '🔗', 'ref', { ref: 'bud', rl: (r) => `${r.name || 'Untitled'} (${r.share === 'Work' || r.share === 'Both' ? r.share : 'Personal'})`, none: '— (not linked)', opt: true, noCol: true, search: true, showWhen: ['share', ['Personal', 'Work']] }),
      f('plc', 'Related to place', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, addNew: 'place', filter: true, refExtra: ROOM_OPTS }), ROOM_F,
      f('sw', 'Software', '💻', 'ref', { ref: 'sw', rl: (r) => r.name, rimg: 'photo', none: 'Not a software subscription' }),
      // also a habit (e.g. Beard trimming, ₹50 each time): the two share their repeat, days, life area and photo; Qty = times per period
      f('hab', 'Habit', '🎯', 'ref', { ref: 'hab', rl: (r) => r.name, none: '—', hide: true }),
      f('payType', 'Payment type', '💳', 'select', { o: ['Cash', 'Free', 'EMI'], default: 'Cash', filter: true, fallback: budgetPayType }),
      f('autopay', 'Autopay', '💳', 'select', { o: ['Yes', 'No'], default: 'No', filter: true }),
      // how often you pay (due dates, bills, totals) and how often you use it (cost per use, a linked habit): a recharge paid quarterly, used daily
      f('rec', 'Payment recurring', '🔁', 'select', { o: RECUR, none: 'Select payment frequency…', must: true, hideWhen: ['payType', ['Free']] }),
      f('due', 'Purchase due date', '📅', 'date', { blank: true, opt: true, hideWhen: ['payType', ['Free']] }),
      f('use', 'Usage recurring', '♻️', 'select', { o: [...RECUR.filter((x) => x !== 'One-time'), 'On demand'], none: 'Same as payment', opt: true, filter: true }),
      f('useDays', 'Used on', '📆', 'multi', { o: DAYS, opt: true, noCol: true, showWhen: ['use', ['Weekly']] }),
      // a weekly budget: which days of the week (Mon … Sun)
      f('days', 'Days', '📆', 'multi', { o: DAYS, opt: true, showWhen: ['rec', ['Weekly']] }),
      // when it falls: a yearly one in which month, and the date (of the month / quarter / that month)
      f('ymon', 'Month', '🗓️', 'select', { o: MONTH_NAMES, none: '—', opt: true, showWhen: ['rec', ['Yearly']], noCol: true }),
      f('mday', 'Date', '📅', 'number', { opt: true, ph: 'Day of the month, 1–31', showWhen: ['rec', ['Monthly', 'Quarterly', 'Yearly']], noCol: true }),
      // fixed: the same each time (rent); variable: changes with use (electricity, groceries)
      f('ctype', 'Cost type', '📐', 'select', { o: ['Fixed cost', 'Variable cost'], none: '—', opt: true, filter: true, hideWhen: ['payType', ['Free']] }),
      // direct: goes into what you sell (ingredients); indirect: running the business (rent, internet). Only for what a business pays
      f('cdir', 'Direct / Indirect', '🧭', 'select', { o: ['Direct cost', 'Indirect cost'], none: '—', opt: true, filter: true, showWhen: ['share', ['Work', 'Both']], hideWhen: ['payType', ['Free']] }),
      f('nw', 'Need / Want', '⚖️', 'select', { o: ['Need', 'Want'], hideWhen: ['share', ['Work']] }), f('important', 'Important?', '📌', 'checkbox'), f('urgent', 'Urgent?', '🚨', 'checkbox'),
      f('selling', 'Selling?', '🛍️', 'checkbox', { opt: true, filter: true }),
      f('sellWhen', 'When sold?', '📅', 'select', { o: ['On demand', 'Anytime', 'Week (specific days)'], none: '—', opt: true, filter: true, showWhen: ['selling', ['on']] }),
      f('sellDays', 'Selling days', '📆', 'multi', { o: DAYS, opt: true, filter: true, showWhen: ['sellWhen', ['Week (specific days)']] }),
      // related to both: a category for each side, personal here and work below
      f('cat', 'Category', '🏷️', 'select', { ...FIN_CAT_SEL, alt: bizCats(['share', ['Work']]), labelWhen: ['share', ['Both'], 'Category for personal'], formOpts: (l, values) => String(values.get('share') || '') === 'Work' ? catOptions(bizCatList(l, selectedBizScopes(values))) : catOptions(l(FIN_CATS_KEY)) }),
      f('catWork', 'Category for work', '💼', 'select', { opts: (l) => catOptions(bizCatList(l)), vic: (l, v) => catIcon(bizCatList(l), v), formOpts: (l, values) => catOptions(bizCatList(l, selectedBizScopes(values))), split: 'Sub-category', opt: true, showWhen: ['share', ['Both']] }),
      { ...PRODUCT_CAT_F(true), keepSuggestionsOpen: true, ph: 'Search and select product categories' },
      // the part of life it's for: the same categories as tasks and habits (Settings)
      // not asked for a work budget (it belongs to a business)
      f('area', 'Area', '🧩', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', opt: true, filter: true, hideWhen: ['share', ['Work']] }),
      // 🧩 a work item's business area (Lists › Areas), like a work goal's or task's: Budget's By business area view groups by it
      { ...WCAT_F, showWhen: ['share', ['Work', 'Both']] },
      WORK_SUB('area'),
      f('kind', 'Service / Goods', '📦', 'select', { o: ['Goods', 'Service', 'Both'], filter: true }),
      // 🚻 who it's for (clothes, toiletries, a haircut…)
      f('gender', 'For which gender', '🚻', 'select', { o: ['Male', 'Female', 'Unisex', 'N/A', 'Other'], none: '—', default: 'N/A', opt: true, filter: true }),
      // what a product is made of and its colour; suggests what was typed before
      f('material', 'Material type', '🧵', 'chips', { opt: true, o: ['Cotton', 'Polyester', 'Wool', 'Silk', 'Linen', 'Denim', 'Leather', 'Rubber', 'Plastic', 'Steel', 'Stainless steel', 'Aluminium', 'Iron', 'Copper', 'Brass', 'Glass', 'Wood', 'Bamboo', 'Paper', 'Cardboard', 'Ceramic', 'Silicone', 'Gold', 'Silver'], from: [['bud', 'material']], ph: 'e.g. Cotton, Steel, Plastic, Leather', filter: true, showWhen: ['kind', ['Goods', 'Both']], hideWhen: ['varOf', ['*']] }),
      f('color', 'Colour', '🎨', 'chips', { opt: true, swatch: true, o: ['Black', 'White', 'Grey', 'Silver', 'Gold', 'Red', 'Maroon', 'Pink', 'Orange', 'Yellow', 'Beige', 'Brown', 'Green', 'Olive', 'Blue', 'Navy blue', 'Sky blue', 'Purple', 'Multicolour', 'Transparent'], from: [['bud', 'color']], ph: 'Pick one or more, e.g. Black, White', filter: true, showWhen: ['kind', ['Goods', 'Both']], hideWhen: ['varOf', ['*']] }),
      // its size and weight, for what's bought as goods
      f('dimL', 'Length', '📏', 'number', { opt: true, noCol: true, noShow: true, ph: 'e.g. 30', hideWhen: [['kind', ['Service']], ['varOf', ['*']]] }),
      f('dimW', 'Width', '↔️', 'number', { opt: true, noCol: true, noShow: true, ph: 'e.g. 20', hideWhen: [['kind', ['Service']], ['varOf', ['*']]] }),
      f('dimH', 'Height', '↕️', 'number', { opt: true, noCol: true, noShow: true, ph: 'e.g. 10', hideWhen: [['kind', ['Service']], ['varOf', ['*']]] }),
      f('dimU', 'Size unit', '📐', 'select', { o: ['cm', 'mm', 'm', 'inch', 'feet'], opt: true, noCol: true, noShow: true, hideWhen: [['kind', ['Service']], ['varOf', ['*']]] }),
      // ⚖️ weights in one unit: gross (with its packing) = tare (the packing) + net weight (what's inside); net fills in from
      // gross − tare. 🧴 volumes in one unit: the capacity (what it can hold) and the net volume (what's inside, e.g. 1 litre).
      f('gross', 'Gross weight', '🏋️', 'number', { opt: true, noCol: true, noShow: true, ph: 'with its packing, e.g. 1.6', hideWhen: ['kind', ['Service']] }),
      f('tare', 'Tare weight', '📦', 'number', { opt: true, noCol: true, noShow: true, ph: 'the packing alone, e.g. 0.1', hideWhen: ['kind', ['Service']] }),
      f('wt', 'Net weight', '⚖️', 'number', { opt: true, noCol: true, noShow: true, ph: 'what’s inside · gross − tare', hideWhen: ['kind', ['Service']] }),
      f('wtU', 'Weight unit', '⚖️', 'select', { o: ['kg', 'g', 'lb', 'ml', 'litre'], opt: true, noCol: true, noShow: true, hideWhen: ['kind', ['Service']] }),
      f('vol', 'Volume (capacity)', '🧴', 'number', { opt: true, noCol: true, noShow: true, ph: 'what it can hold, e.g. 1.2', hideWhen: ['kind', ['Service']] }),
      f('netVol', 'Net volume', '💧', 'number', { opt: true, noCol: true, noShow: true, ph: 'what’s inside, e.g. 1', hideWhen: ['kind', ['Service']] }),
      f('volU', 'Volume unit', '🧴', 'select', { o: ['ml', 'litre', 'cubic cm', 'cubic m', 'fl oz', 'gallon'], opt: true, noCol: true, noShow: true, hideWhen: ['kind', ['Service']] }),
      // when it applies; "All seasons" shows under every season's filter
      f('season', 'Season', '🌦️', 'multi', { o: ['Summer', 'Monsoon', 'Autumn', 'Winter', 'Spring', 'All seasons'], opt: true, filter: true, search: true, any: 'All seasons' }),
      f('qty', 'Qty', '🔢', 'number', { opt: true }),
      // base: the unit it's measured in when used (g, ml); purchase: the unit it's bought in (kg, litre, box), each with how many: 1 kg bought = 1000 g. Not asked for a service
      f('baseUnit', 'Base unit', '📏', 'combo', { opt: true, create: 'unit', o: UNITS, from: [['bud', 'baseUnit'], ['bud', 'buyUnit']], hideWhen: ['kind', ['Service']] }),
      f('baseQty', 'Base unit value', '🔢', 'number', { opt: true, ph: 'e.g. 1000', hideWhen: ['kind', ['Service']] }),
      f('buyUnit', 'Purchase unit', '🛒', 'combo', { opt: true, create: 'unit', o: UNITS, from: [['bud', 'baseUnit'], ['bud', 'buyUnit']], hideWhen: ['kind', ['Service']] }),
      f('buyQty', 'Purchase unit value', '🔢', 'number', { opt: true, ph: 'e.g. 1', hideWhen: ['kind', ['Service']] }),
      // related to both: what's bought for work can come in a different size
      f('buyQtyWork', 'Purchase unit value for work', '💼', 'number', { opt: true, ph: 'Leave empty if the same', showWhen: ['share', ['Both']], hideWhen: ['kind', ['Service']] }),
      // 🥗 a food item's nutrition (from its pack), per so many base units (100 g, 1 piece…): a dish's macros are worked out from these
      f('nPer', 'Nutrition per (base units)', '🥗', 'number', { opt: true, blank: true, ph: 'e.g. 100 (per 100 g), or 1 (per piece)', showWhen: ['cat', [FOOD_CAT]] }),
      f('nCal', 'Calories', '🔥', 'number', { opt: true, blank: true, showWhen: ['cat', [FOOD_CAT]] }), f('nPro', 'Protein (g)', '💪', 'number', { opt: true, blank: true, showWhen: ['cat', [FOOD_CAT]] }),
      f('nCarb', 'Carbs (g)', '🍞', 'number', { opt: true, blank: true, showWhen: ['cat', [FOOD_CAT]] }), f('nFat', 'Fats (g)', '🥑', 'number', { opt: true, blank: true, showWhen: ['cat', [FOOD_CAT]] }),
      f('nFib', 'Fiber (g)', '🌾', 'number', { opt: true, blank: true, showWhen: ['cat', [FOOD_CAT]] }),
      // an item for Both can need a different number on each side: Qty is the personal one, and the total covers both
      f('qtyWork', 'Qty for work', '💼', 'number', { opt: true, noCol: true, showWhen: ['share', ['Both']] }),
      f('arch', 'Archived', '🗄️', 'checkbox', { opt: true, noCol: true, noShow: true, mini: true }),
      // prices are per piece; the total is worked out from the ideal one
      f('idealName', 'Ideal version name', '🏷️', 'text', { opt: true, noCol: true, noShow: true, ph: 'Name and / or link, e.g. Sony WH-1000XM5', hideWhen: ['payType', ['Free']] }), f('idealUrl', 'Ideal version link', '🔗', 'url', { opt: true, noCol: true, noShow: true, ph: 'https://… (a product page)', hideWhen: ['payType', ['Free']] }), f('ideal', 'Ideal price (best product)', '🎯', 'number', { m: true, opt: true, hideWhen: ['payType', ['Free']] }), f('minName', 'Minimum version name', '🏷️', 'text', { opt: true, noCol: true, noShow: true, ph: 'Name and / or link, e.g. Boat Rockerz 450', hideWhen: ['payType', ['Free']] }), f('minUrl', 'Minimum version link', '🔗', 'url', { opt: true, noCol: true, noShow: true, ph: 'https://… (a product page)', hideWhen: ['payType', ['Free']] }), f('min', 'Minimum price (need basis, cheapest)', '🔻', 'number', { m: true, opt: true, hideWhen: ['payType', ['Free']] }),
      // what you're buying it at now / ready to pay; the total is worked out from it (from the ideal price when it's blank)
      // 🏷️ each version's brands, as many as you like (the budget page gathers them into Brands, which the charts, filters and vendors go by)
      f('minBrand', 'Minimum version brands', '🏷️', 'chips', { opt: true, noCol: true, noShow: true, quiet: true, ph: 'e.g. Boat', from: [['ven', 'name', '🏪 Vendor'], ['bud', 'brands'], ['exp', 'brand']], logoFrom: ['ven', 'name', 'logo'], hideWhen: ['payType', ['Free']] }), f('curBrand', 'Current version brands', '🏷️', 'chips', { opt: true, noCol: true, noShow: true, quiet: true, ph: 'e.g. Sony', from: [['ven', 'name', '🏪 Vendor'], ['bud', 'brands'], ['exp', 'brand']], logoFrom: ['ven', 'name', 'logo'], hideWhen: ['payType', ['Free']] }), f('idealBrand', 'Ideal version brands', '🏷️', 'chips', { opt: true, noCol: true, noShow: true, quiet: true, ph: 'e.g. Bose', from: [['ven', 'name', '🏪 Vendor'], ['bud', 'brands'], ['exp', 'brand']], logoFrom: ['ven', 'name', 'logo'], hideWhen: ['payType', ['Free']] }),
      f('curName', 'Current version name', '🏷️', 'text', { opt: true, noCol: true, noShow: true, ph: 'Name and / or link, e.g. Sony WH-CH720N', hideWhen: ['payType', ['Free']] }), f('curUrl', 'Current version link', '🔗', 'url', { opt: true, noCol: true, noShow: true, ph: 'https://… (a product page)', hideWhen: ['payType', ['Free']] }), f('cur', 'Current price (buying at / ready to pay)', '🛒', 'number', { m: true, opt: true, hideWhen: ['payType', ['Free']] }),
      f('lim', 'Total amount', '💵', 'number', { m: true, hide: true, mul: ['qty', 'cur'], mulAvg: ['min', 'ideal'] }),
      // 🧾 what one purchase unit costs: its value × the current price (e.g. a pack of 100 spoons at ₹1.65 each = ₹165)
      f('buyPrice', 'Purchase price', '🧾', 'number', { m: true, opt: true, noCol: true, mul: ['buyQty', 'cur'], hideWhen: [['kind', ['Service']], ['payType', ['Free']]], ph: 'Purchase unit value × current price' }),
      // 📏 what one base unit (base unit value of base unit, e.g. 100 g) costs: worked out from current price per purchase unit and unit conversion (1 kg at ₹100, base unit 100 g → ₹10)
      f('basePrice', 'Base unit price', '📏', 'number', { m: true, opt: true, noCol: true, calc: (v) => budgetBaseUnitPrice(v), hideWhen: [['kind', ['Service']], ['payType', ['Free']]], ph: 'From current price and base / purchase units' }),
      // ⚖️ ingredient costing: price for buyQty of buyUnit ÷ base units it converts to (kg→g, L/litre→ml, pcs), after optional yield loss
      f('yieldPercent', 'Yield (%)', '🌿', 'number', { opt: true, noCol: true, ph: 'Default 100 — usable % after peeling/trimming', hideWhen: [['kind', ['Service']], ['payType', ['Free']]] }),
      f('pricePerBaseUnit', 'Price per base unit', '⚖️', 'text', { noCol: true, derive: (b: any) => budgetUnitPriceText(b) }),
      // 📦 how many you have; in stock only when it covers the qty (lib/budstock: the budget page works `stock` out from it)
      f('emiDownPayment', 'Down payment paid', '💰', 'number', { m: true, opt: true, blank: true, noCol: true, ph: 'Amount already paid upfront', showWhen: ['payType', ['EMI']] }),
      f('emiTotal', 'Total EMI instalments', '💳', 'number', { opt: true, blank: true, noCol: true, ph: 'e.g. 12', showWhen: ['payType', ['EMI']], needWhen: (fd) => fd.get('payType') === 'EMI' }),
      f('emiAmount', 'Amount per EMI', '💵', 'number', { m: true, opt: true, blank: true, noCol: true, showWhen: ['payType', ['EMI']], needWhen: (fd) => fd.get('payType') === 'EMI' }),
      f('emiLeft', 'EMIs left', '💳', 'text', { derive: (budget, list) => {
        const emi = budgetEmi(budget, list?.('exp') ?? []);
        return emi ? `${emi.left} of ${emi.total}` : '';
      } }),
      f('have', 'In stock (qty)', '📦', 'number', { opt: true, ph: 'How many you have now, e.g. 2' }),
      f('stock', 'In stock?', '📦', 'checkbox', { yn: ['In stock', 'Out of stock'], tick: true, hide: true }),
      f('brands', 'Brands', '🏷️', 'chips', { opt: true, quiet: true, ph: 'e.g. Colgate', from: [['ven', 'name', '🏪 Vendor'], ['bud', 'brands'], ['exp', 'brand']], logoFrom: ['ven', 'name', 'logo'], filter: true }),
      f('direct', 'Bought from the brand directly', '🏷️', 'checkbox', { mini: true }),
      f('merch', 'Where you buy it', '🏪', 'chips', { opt: true, hideWhen: ['direct', ['on']], ph: 'Shops or apps, e.g. Blinkit, Zomato, the local shop', from: [['ven', 'name', '🏪 Vendor'], ...OWN_WORK, ['exp', 'merch'], ['bud', 'merch']], logoFrom: ['ven', 'name', 'logo'], filter: true }),
      f('tags', 'Tags', '🔖', 'tags', { opt: true, ph: 'e.g. trip, office', filter: true }),
      f('docs', 'Documents', '📄', 'links', { opt: true, noCol: true, ph: 'Search your docs (Aadhaar, PAN, passport…)', links: DOC_LINKS }),
      f('inBag', 'Part of which bag', '👜', 'ref', { ref: 'bag', rl: (r) => `${r.icon ? r.icon + ' ' : '👜 '}${r.name}${r.kept ? ` · ${r.kept}` : ''}`, rimg: 'photo', none: '— Not in a bag', opt: true, filter: true, search: true, refExtra: [['N/A', 'N/A']] }),
      // 👜 a storage (bag, box, cupboard…): it's also in Lists › Bags, with what's kept in it
      f('isBag', 'Is it a storage? (bag, box, cupboard…)', '👜', 'checkbox', { noCol: true }),
      f('bagKept', 'Storage kept at', '📍', 'combo', { opt: true, noCol: true, noShow: true, from: [['bag', 'kept']], ph: 'e.g. Bedroom cupboard', showWhen: ['isBag', ['on']] }),
      f('inside', "What's inside", '📦', 'links', { opt: true, noCol: true, ph: 'Search your budget items', links: [['bud', 'name', '🎯 Budget item', 'photo']], showWhen: ['isBag', ['on']] }),
      // 🏭 a fixed (non-current) asset: bought once and used for years (e.g. kitchen equipment, an EV loader), so it's
      // depreciated over its useful life; its book value and depreciation show in Budget › Analytics (lib/assets)
      f('asset', 'Fixed asset (non-current)?', '🏭', 'checkbox', { yn: ['Fixed asset', 'Not an asset'], filter: true, noCol: true }),
      f('aDate', 'Purchase date', '📅', 'date', { blank: true, opt: true, noCol: true, showWhen: ['asset', ['on']] }),
      f('aCost', 'Purchase cost (CapEx)', '💰', 'number', { m: true, opt: true, noCol: true, showWhen: ['asset', ['on']], ph: 'What it cost to buy and install' }),
      f('aLife', 'Useful life (years)', '⏳', 'number', { opt: true, noCol: true, showWhen: ['asset', ['on']], ph: 'e.g. 7' }),
      f('aSalvage', 'Salvage / residual value', '♻️', 'number', { m: true, opt: true, noCol: true, showWhen: ['asset', ['on']], ph: 'What it will fetch at the end' }),
      f('aMethod', 'Depreciation method', '📉', 'select', { o: ['Straight line', 'Written-down value (WDV)'], opt: true, noCol: true, showWhen: ['asset', ['on']] }),
      f('aRate', 'WDV rate (% a year)', '％', 'number', { opt: true, noCol: true, showWhen: ['aMethod', ['~WDV']], ph: 'e.g. 15' }),
      f('aTag', 'Asset tag / serial no.', '🔖', 'text', { opt: true, noCol: true, showWhen: ['asset', ['on']] }),
      f('aWarranty', 'Warranty until', '🛡️', 'date', { blank: true, opt: true, noCol: true, showWhen: ['asset', ['on']] }),
      f('aCond', 'Condition', '🩺', 'select', { o: ['New', 'Good', 'Needs repair', 'Out of service'], none: '—', opt: true, noCol: true, filter: true, showWhen: ['asset', ['on']] }),
      f('aDisposed', 'Disposed / sold on', '🗑️', 'date', { blank: true, opt: true, noCol: true, showWhen: ['asset', ['on']] }),
      f('aSale', 'Sold for', '💵', 'number', { m: true, opt: true, noCol: true, showWhen: ['aDisposed', ['*']] }),
      f('notes', 'Description', '🗒️'),
    ],
    // the form in three boxes: what it is, what it costs, and the rest
    sections: [
      ['📝 Main', ['varOf', 'varType', 'varValue', 'share', 'biz', 'photo', 'name', 'budgetType', 'activitySync', 'activityKey', 'relOf', 'important', 'urgent', 'selling', 'sellWhen', 'sellDays', 'payType', 'due', 'tags',
        '§ 🏷️ Categories', 'cat', 'catWork', 'pcatg', 'area', 'wcat', 'work', 'nw', 'season', 'gender']],
      ['📦 Product info', ['kind', 'material', 'color', 'brands', 'direct', 'merch',
        '§ 📏 Sizing', 'dimL', 'dimW', 'dimH', 'dimU', 'gross', 'tare', 'wt', 'wtU', 'vol', 'netVol', 'volU',
        '§ 🛒 Purchasing', 'buyUnit', 'buyQty', 'buyQtyWork', 'buyPrice',
        '§ 📏 Base', 'baseUnit', 'baseQty', 'basePrice', 'yieldPercent', 'pricePerBaseUnit', '§ 🥗 Nutrition', 'nPer', 'nCal', 'nPro', 'nCarb', 'nFat', 'nFib']],
      ['💰 Pricing', ['ctype', 'cdir', 'rec', 'days', 'mday', 'ymon', 'use', 'useDays', 'qty', 'qtyWork',
        '§ Minimum price', 'minName', 'minBrand', 'minUrl', 'min',
        '§ Current price', 'curName', 'curBrand', 'curUrl', 'cur',
        '§ Ideal version price', 'idealName', 'idealBrand', 'idealUrl', 'ideal', 'lim',
        '§ EMI', 'emiDownPayment', 'emiTotal', 'emiAmount']],
      ['🏭 Fixed asset', ['asset', 'aDate', 'aCost', 'aLife', 'aSalvage', 'aMethod', 'aRate', 'aTag', 'aWarranty', 'aCond', 'aDisposed', 'aSale']],
      ['🗂️ Others', ['__pics', 'notes', 'isHab', 'twin', 'plc', 'room', 'sw', 'have', 'stock', 'docs', 'inBag', 'isBag', 'bagKept', 'inside', 'arch']],
    ],
  },
  debt: {
    f: [
      ...SIDE_F(),
      f('direction', 'Direction', '↔️', 'select', { o: ['Owed', 'Lent'], noCol: true }),
      f('name', 'Debt name', '💳', 'combo', {
        opt: true,
        from: [['bud', 'name', '🎯 Budget']],
        sl: (r) => r.cat || '🎯 Budget',
        ph: 'Search Budget, type a name, or leave blank to use the contact’s name',
      }),
      f('bud', 'Budget', '🎯', 'ref', { ref: 'bud', rl: (r) => r.name, opt: true, hide: true, noCol: true, noShow: true }),
      f('con', 'Contact', '👤', 'ref', { ref: 'con', rl: (r) => [r.name, contactPhoneLabel(r)].filter(Boolean).join(' '), rimg: 'photo', none: 'No contact', opt: true, addNew: 'contact' }),
      // 📅 when the money was first taken (or lent), and 🎯 by when it's to be paid back
      f('date', 'First taken on', '📅', 'date', { opt: true }),
      f('due', 'Due / deadline', '🎯', 'date', { opt: true, blank: true }),
      f('deadlineStatus', 'Days left', '⏳', 'text', { derive: (r) => (!r.cleared && debtDeadlineStatus(r.due)) || '—' }),
      // 👍 good debt (it builds something: a home, an education, a business) or 👎 bad debt (for spending); asked for what you owe
      f('gb', 'Good or bad debt?', '⚖️', 'select', { o: ['👍 Good debt', '👎 Bad debt'], none: '—', must: true, filter: true, hideWhen: ['direction', ['Lent']] }),
      f('orig', 'Amount', '💰', 'number', { m: true, ph: 'The full amount, at the start' }),
      // worked out: the amount less what's been paid back (Towards debt on expenses, Repays a loan on money in)
      f('bal', 'Balance', '🧾', 'number', { m: true, derive: (r) => r.bal }),
      f('rate', 'Interest % p.a.', '📈', 'number', { opt: true }),
      f('pay', 'Instalment', '🗓️', 'number', { m: true, opt: true, ph: 'What you pay each time, if in parts' }),
      f('payType', 'Instalment repeats', '🔁', 'select', { o: ['Monthly', 'One-time', 'Yearly', 'Quarterly'], opt: true }),
      // (📆 Due, short / long term, is no longer asked: 🎯 Due / deadline's date decides it; what was picked before stays)
      f('term', 'Due', '📆', 'select', { o: DEBT_TERMS, opt: true, workOnly: true, hide: true, noCol: true, noShow: true }),
    ],
  },
  inv: { f: [...SIDE_F(), f('name', 'Investment', '💹'), f('type', 'Types', '🧩', 'select', { filter: true, ranked: true, none: 'Select type', opts: (list) => {
    const budgets = list('bud')
      .filter((b: any) => b.budgetType === 'Investment')
      .map((b: any) => String(b.name || '').trim())
      .filter((name: string, i: number, names: string[]) => !!name && names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === i);
    const extras = ['FD', 'PPF/EPF', ...budgets].filter((x) => !INV_TYPES.some((t) => t.toLowerCase() === x.toLowerCase()));
    const seen = new Set<string>();
    return [...INV_TYPES, ...extras.filter((x) => { const k = x.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })];
  } }),
  // 📈 Stocks
  f('stkSym', 'Company / ticker symbol', '📈', 'text', { opt: true, noShow: true, showWhen: ['type', ['Stocks']], ph: 'e.g. RELIANCE, TCS, AAPL' }),
  f('stkExch', 'Exchange', '🏛️', 'select', { opt: true, noShow: true, showWhen: ['type', ['Stocks']], o: ['NSE', 'BSE', 'NYSE', 'NASDAQ', 'Other'] }),
  f('stkQty', 'Number of shares', '🔢', 'number', { opt: true, noShow: true, showWhen: ['type', ['Stocks']] }),
  f('stkAvg', 'Average buy price per share', '💵', 'number', { opt: true, noShow: true, showWhen: ['type', ['Stocks']], m: true }),
  f('stkSector', 'Sector', '🏭', 'text', { opt: true, noShow: true, showWhen: ['type', ['Stocks']], ph: 'e.g. Banking, IT, Energy' }),
  // 📜 Bonds
  f('bndIssuer', 'Issuer', '🏛️', 'text', { opt: true, noShow: true, showWhen: ['type', ['Bonds']], ph: 'e.g. Government of India, NHAI' }),
  f('bndCoupon', 'Coupon / interest rate (%)', '📊', 'number', { opt: true, noShow: true, showWhen: ['type', ['Bonds']] }),
  f('bndFace', 'Face value', '💰', 'number', { opt: true, noShow: true, showWhen: ['type', ['Bonds']], m: true }),
  f('bndMat', 'Maturity date', '⏳', 'date', { opt: true, blank: true, noShow: true, showWhen: ['type', ['Bonds']] }),
  f('bndRating', 'Credit rating', '⭐', 'text', { opt: true, noShow: true, showWhen: ['type', ['Bonds']], ph: 'e.g. AAA, AA+' }),
  // 📊 Mutual fund
  f('mfAmc', 'Fund house (AMC)', '🏦', 'text', { opt: true, noShow: true, showWhen: ['type', ['Mutual fund', 'Mutual Fund']], ph: 'e.g. SBI Mutual Fund, HDFC AMC' }),
  f('mfCat', 'Fund category', '🗂️', 'select', { opt: true, noShow: true, showWhen: ['type', ['Mutual fund', 'Mutual Fund']], o: ['Equity', 'Debt', 'Hybrid', 'Index fund', 'ELSS', 'Liquid', 'Other'] }),
  f('mfUnits', 'Units held', '🔢', 'number', { opt: true, noShow: true, showWhen: ['type', ['Mutual fund', 'Mutual Fund']] }),
  f('mfNav', 'NAV per unit', '💵', 'number', { opt: true, noShow: true, showWhen: ['type', ['Mutual fund', 'Mutual Fund']], m: true }),
  f('mfFolio', 'Folio number', '🔖', 'text', { opt: true, noShow: true, showWhen: ['type', ['Mutual fund', 'Mutual Fund']] }),
  f('mfSip', 'Monthly SIP amount', '🔁', 'number', { opt: true, noShow: true, showWhen: ['type', ['Mutual fund', 'Mutual Fund']], m: true }),
  // 🪙 Gold
  f('goldForm', 'Form', '🪙', 'select', { opt: true, noShow: true, showWhen: ['type', ['Gold']], o: ['Jewellery', 'Coins', 'Bars', 'Gold ETF', 'Sovereign Gold Bond (SGB)', 'Digital gold'] }),
  f('goldPurity', 'Purity', '✨', 'select', { opt: true, noShow: true, showWhen: ['type', ['Gold']], o: ['24K (99.9%)', '22K (91.6%)', '20K', '18K (75%)', 'Other'] }),
  f('goldWt', 'Weight (grams)', '⚖️', 'number', { opt: true, noShow: true, showWhen: ['type', ['Gold']] }),
  f('goldRate', 'Rate paid per gram', '💵', 'number', { opt: true, noShow: true, showWhen: ['type', ['Gold']], m: true }),
  // 🥈 Silver
  f('silvForm', 'Form', '🥈', 'select', { opt: true, noShow: true, showWhen: ['type', ['Silver']], o: ['Jewellery', 'Coins', 'Bars', 'Silver ETF', 'Utensils', 'Other'] }),
  f('silvPurity', 'Purity', '✨', 'select', { opt: true, noShow: true, showWhen: ['type', ['Silver']], o: ['999 (Pure)', '925 (Sterling)', 'Other'] }),
  f('silvWt', 'Weight (grams)', '⚖️', 'number', { opt: true, noShow: true, showWhen: ['type', ['Silver']] }),
  f('silvRate', 'Rate paid per gram', '💵', 'number', { opt: true, noShow: true, showWhen: ['type', ['Silver']], m: true }),
  // ₿ Cryptocurrency
  f('cryCoin', 'Coin / token', '🪙', 'text', { opt: true, noShow: true, showWhen: ['type', ['Cryptocurrency', 'Crypto']], ph: 'e.g. Bitcoin (BTC), Ethereum (ETH)' }),
  f('cryQty', 'Units held', '🔢', 'number', { opt: true, noShow: true, showWhen: ['type', ['Cryptocurrency', 'Crypto']] }),
  f('cryAvg', 'Average buy price per unit', '💵', 'number', { opt: true, noShow: true, showWhen: ['type', ['Cryptocurrency', 'Crypto']], m: true }),
  f('cryWallet', 'Exchange / wallet', '👛', 'text', { opt: true, noShow: true, showWhen: ['type', ['Cryptocurrency', 'Crypto']], ph: 'e.g. WazirX, Binance, Ledger' }),
  // 💼 Business
  f('busName', 'Business name', '💼', 'combo', { opt: true, noShow: true, showWhen: ['type', ['Business']], from: [['biz', 'name']], logoFrom: ['biz', 'name', 'logo'], ph: 'Pick one of your businesses or type a name' }),
  f('busStake', 'Ownership stake (%)', '📊', 'number', { opt: true, noShow: true, showWhen: ['type', ['Business']] }),
  f('busRole', 'Role / stake type', '🎭', 'select', { opt: true, noShow: true, showWhen: ['type', ['Business']], o: ['Founder', 'Co-founder', 'Partner', 'Investor / shareholder', 'Other'] }),
  f('busDate', 'Invested on', '📅', 'date', { opt: true, blank: true, noShow: true, showWhen: ['type', ['Business']] }),
  // 🏠 Real estate
  f('reKind', 'Property type', '🏠', 'select', { opt: true, noShow: true, showWhen: ['type', ['Real estate', 'Real Estate']], o: ['Residential', 'Commercial', 'Plot / Land', 'Agricultural land', 'Other'] }),
  f('reLoc', 'Location', '📍', 'text', { opt: true, noShow: true, showWhen: ['type', ['Real estate', 'Real Estate']], ph: 'e.g. Gurgaon, Sector 57' }),
  f('reArea', 'Area (sq ft)', '📐', 'number', { opt: true, noShow: true, showWhen: ['type', ['Real estate', 'Real Estate']] }),
  f('reRent', 'Monthly rent / income', '🏘️', 'number', { opt: true, noShow: true, showWhen: ['type', ['Real estate', 'Real Estate']], m: true }),
  // 🗂️ Other
  f('othDetails', 'Investment details', '📋', 'text', { opt: true, para: true, noShow: true, showWhen: ['type', ['Other']], ph: 'e.g. FD, PPF, NPS, chit fund — bank, term, interest rate, account no…' }),
  f('cost', 'Amount invested', '💰', 'number', { m: true }), f('val', 'Current value', '📊', 'number', { m: true }),
  f('notes', 'Notes', '🗒️', 'text', { para: true, opt: true })] },
  // the bank is picked from Vendors (Brands), with its logo; a new one is added there
  bank: { f: [
      // personal, a business's (its own tab), or both
      f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
      { ...BIZ_F, l: 'Which business', many: true, showWhen: ['share', ['Work', 'Both']] },
      f('bank', 'Bank name', '🏦', 'combo', { ph: 'Search vendors or type a bank, e.g. HDFC Bank', from: [['ven', 'name'], ['bank', 'bank']], logoFrom: ['ven', 'name', 'logo'], create: 'vendor' }), f('logo', 'Bank logo', '🏛️', 'file', { img: true, opt: true }),
      // whose account it is: money paid to them (an expense) is credited to it, money received from them (money in) taken from it
      f('con', 'Account holder', '👤', 'ref', { ref: 'con', rl: (r) => r.name, rimg: 'photo', search: true, none: '— (not linked to a contact)', opt: true, filter: true }),
      f('atype', 'Account type', '🧩', 'select', { o: ['Savings', 'Salary', 'Current', 'Fixed Deposit', 'Recurring Deposit', 'Other'] }), f('purpose', 'Purpose', '🎯', 'combo', { o: ['Daily spending', 'Emergency fund', 'Salary account', 'Savings', 'Bills and utilities', 'Business', 'Investments', 'Travel', 'Education', 'Family expenses'], from: [['bank', 'purpose']], ph: 'Choose a purpose or type your own', filter: true, create: 'purpose' }), f('acc', 'Account number', '🔢', 'text', { mask: 1, opt: true }), f('cid', 'Customer ID', '🪪', 'text', { opt: true, mask: 1, ph: 'Your net banking user / customer ID' }), f('card', 'Card number', '💳', 'text', { opt: true, mask: 1, p: '[0-9 ]{12,23}', ph: '16 digits' }),
      f('cexp', 'Card expiry', '📆', 'text', { opt: true, p: '(0[1-9]|1[0-2])/[0-9]{2}', ph: 'MM/YY' }), f('cvv', 'CVV', '🔒', 'password', { opt: true, mask: 2, p: '[0-9]{3,4}', ph: '3–4 digits' }),
      f('ifsc', 'IFSC code', '🔤', 'text', { opt: true, up: true, p: '[A-Za-z]{4}0[A-Za-z0-9]{6}', ph: 'HDFC0001234' }), f('branch', 'Branch', '🏢', 'text', { opt: true }), f('bal', 'Balance', '🧾', 'number', { m: true, opt: true }),
      f('interestRate', 'Annual interest rate (%)', '📈', 'number', { opt: true, blank: true, ph: 'e.g. 3.5', fmt: v => String(v ?? '') === '' ? '—' : `${v}%` }),
      f('estimatedInterest', 'Estimated yearly interest', '💰', 'number', { m: true, derive: r => bankInterestEstimate(r.bal, r.interestRate)?.yearly ?? '', fmt: v => v === '' ? '—' : moneyFine(v) }),
      f('upi', 'UPI ID', '📲', 'text', { opt: true }),
      // 📱 its payment QR code (a photo or screenshot of it), to show when someone pays you; tap it to see it big
      f('qr', 'Payment QR code', '📱', 'file', { img: true, opt: true }),
      // 🔑 where you sign in, like software's and logins' access link
      f('acurl', 'Net banking link', '🔑', 'text', { opt: true, web: true, ph: 'Where you sign in, e.g. netbanking.hdfcbank.com' }),
      f('tags', 'Tags', '🔖', 'tags', { opt: true, ph: 'e.g. primary, joint, business', filter: true }), f('notes', 'Notes', '🗒️')], sort: 'bank', asc: true },

  /* ---------- Health ---------- */
  // Diet › Dishes: what the Food logger and Meal planner pick from; what one's typed there joins it
  dish: { f: [f('name', 'Name', '🍲'), f('isIngr', 'Is it an ingredient also?', '🧺', 'checkbox', { yn: ['Also an ingredient', 'Just a dish'], noCol: true }), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('vegt', 'Vegetarian or eggetarian?', '🥗', 'select', { o: ['🟢 Vegetarian', '🟡 Eggetarian'], pills: true, filter: true }), HEALTH_F, f('selling', 'Selling?', '🛍️', 'checkbox', { opt: true, filter: true }), f('sellWhen', 'When sold?', '📅', 'select', { o: ['On demand', 'Anytime', 'Week (specific days)'], none: '—', opt: true, filter: true, showWhen: ['selling', ['on']] }), f('sellDays', 'Selling days', '📆', 'multi', { o: DAYS, opt: true, filter: true, showWhen: ['sellWhen', ['Week (specific days)']] }), f('mtype', 'Meal time type', '🍽️', 'multi', { o: MEAL_TYPES, opt: true, filter: true }), f('cuisine', 'Cuisine type', '🌍', 'combo', { opt: true, o: ['Indian', 'North Indian', 'South Indian', 'Gujarati', 'Punjabi', 'Bengali', 'Chinese', 'Italian', 'Mexican', 'Thai', 'Japanese', 'Continental', 'Middle Eastern', 'American'], from: [['dish', 'cuisine']], filter: true, ph: 'Search or type a cuisine' }), f('cal', 'Calories', '🔥', 'number', { opt: true }), f('pro', 'Protein (g)', '💪', 'number', { opt: true }), f('carb', 'Carbs (g)', '🍞', 'number', { opt: true }), f('fat', 'Fats (g)', '🥑', 'number', { opt: true }), f('fib', 'Fiber (g)', '🌾', 'number', { opt: true }), f('dkind', 'Meal type', '🍛', 'select', { o: ['Sabzi', 'Curry', 'Snack', 'Beverage', 'Bread', 'Other', 'Sweet', 'Rice'], none: '—', opt: true, filter: true }), f('ingr', 'Ingredients', '🧺', 'links', { opt: true, links: [['bud', 'name', '🧺 Budget', 'photo']], linkIf: isFoodBudget, amounts: (b) => b.baseUnit || '', ph: 'Search food items in your budget' }), f('season', 'Season', '🌦️', 'multi', { o: ['Summer', 'Monsoon', 'Autumn', 'Winter', 'Spring', 'All seasons'], opt: true, filter: true, any: 'All seasons' }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', noScope: true, sections: [['Main', ['name', 'photo', 'vegt', 'health', 'selling', 'sellWhen', 'sellDays', 'mtype', 'cuisine', 'isIngr']], ['Macros', ['cal', 'pro', 'carb', 'fat', 'fib']], ['Other', ['season', 'notes', '__pics', 'dkind', 'ingr']]] },
  prodcat: { f: [f('name', 'Product category', '🛍️', 'text', { ph: 'e.g. Stationery' }), f('gstRate', 'GST (%)', '🧾', 'select', { o: GST_RATES, none: 'Unspecified', opt: true, fmt: (v) => String(v ?? '') === '' ? '—' : `${v}%` }), f('icon', 'Icon', '😀', 'text', { opt: true, ph: 'An emoji, e.g. ✏️' }), f('notes', 'Notes', '🗒️', 'text', { opt: true, quiet: true })], sort: 'name', asc: true, unique: 'name', noScope: true },
  // 💧 Diet › Water: how much you drank, to stay hydrated (goal: S.waterGoal ml a day)
  water: { f: [f('date', 'Date', '📅', 'date'), f('time', 'Time', '🕒', 'time', { now: true, opt: true }), f('ml', 'How much (ml)', '💧', 'number', { ph: 'e.g. 250 for a glass, 1000 for a litre', fmt: (v) => fmtWater(+v) }), f('notes', 'Notes', '🗒️', 'text', { opt: true, quiet: true })], sort: 'date', noScope: true },
  meal: { f: [f('date', 'Date', '📅', 'date', { yesterday: true }), f('meal', 'Meal time type', '🍽️', 'select', { o: MEAL_TYPES, nativeSelect: true }), f('time', 'Time', '🕒', 'time', { now: true, unsure: 'Not sure', unsureFirst: true }), f('food', 'Meal or ingredients', '🥗', 'chips', { opt: true, from: [['dish', 'name', '🍲 Dish'], ['meal', 'food']], logoFrom: ['dish', 'name', 'photo'], opts: dietBudgetItems, oHint: '🛒 Diet budget item', ph: 'Search your dishes and Diet budget items, or type a new one', qtyIn: 'fqty' }), f('fqty', 'Quantities', '🔢', 'text', { opt: true, hide: true, noCol: true, noShow: true }), f('source', 'Homemade or outside?', '🍳', 'select', { o: ['Homemade', 'Outside'], none: 'Choose homemade or outside', filter: true }), HEALTH_F, f('madeBy', 'Made by whom', '👨‍🍳', 'combo', { opt: true, filter: true, from: [['con', 'name', '👤 Contact'], ['ven', 'name', '🏪 Organization'], ['meal', 'madeBy']], logoFrom: ['ven', 'name', 'logo'], create: 'maker', createAs: [['con', '👤 a person (Contacts)'], ['ven', '🏪 a shop / restaurant / brand (Organization)']], ph: 'e.g. Mom, the cook, a restaurant or brand' }), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), // calories and macros aren't asked: they come from the meal's dishes (Diet › Dishes)
    f('cal', 'Calories', '🔥', 'number', { opt: true, hide: true }),
    f('carb', 'Carbs (g)', '🍞', 'number', { opt: true, hide: true }), f('pro', 'Protein (g)', '💪', 'number', { opt: true, hide: true }), f('fib', 'Fiber (g)', '🌾', 'number', { opt: true, hide: true }), f('fat', 'Fats (g)', '🥑', 'number', { opt: true, hide: true })], sort: 'date', name: 'food' },
  // sets, reps and duration are separate boxes (they used to share one "Sets × reps / duration" text box, `det`)
  // the muscles you train: a name, a photo and notes (Physical › Muscles lists each one's exercises)
  // 🧘 Physical › Yoga: your poses (asanas) and breathing practices, each with how it's done and what it's for
  yoga: { f: [
    f('name', 'Pose', '🧘', 'text', { ph: 'e.g. Downward dog' }), f('sa', 'Sanskrit name', '🕉️', 'text', { opt: true, ph: 'e.g. Adho Mukha Svanasana' }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('ptype', 'Type', '🧩', 'select', { o: YOGA_TYPES, none: '—', opt: true, filter: true }),
    f('level', 'Level', '📶', 'select', { o: ['Beginner', 'Intermediate', 'Advanced'], none: '—', opt: true, filter: true, inline: true }),
    f('hold', 'Hold for', '⏱️', 'number', { opt: true, ph: 'Seconds, e.g. 30', fmt: (v) => (+v ? (+v >= 60 ? `${Math.floor(+v / 60)} min${+v % 60 ? ` ${+v % 60} s` : ''}` : `${+v} s`) : '—') }),
    f('breaths', 'Or breaths', '🌬️', 'number', { opt: true, ph: 'e.g. 5' }),
    f('sides', 'Each side?', '↔️', 'checkbox', { yn: ['Each side', 'Once'] }),
    f('focus', 'Works / stretches', '💪', 'chips', { opt: true, o: MUSCLES, from: [['muscle', 'name'], ['yoga', 'focus']], filter: true, ph: 'e.g. Hamstrings, Back' }),
    f('benefits', 'Benefits', '✨', 'text', { para: true, opt: true, ph: 'e.g. Calms the mind, stretches the spine' }),
    f('steps', 'How to do it', '🪜', 'text', { para: true, opt: true, ph: 'One step per line' }),
    f('caution', 'Avoid if', '⚠️', 'text', { opt: true, ph: 'e.g. Wrist injury, high blood pressure' }),
    f('notes', 'Notes', '🗒️'),
    IN_PLAN_F,
  ], sort: 'name', asc: true, unique: 'name' },
  // 🧰 how an exercise is done: with equipment or with your own bodyweight
  exer: { f: [f('name', 'Exercise', '🏋️'), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('mus', 'Muscle', '💪', 'combo', { opt: true, o: MUSCLES, from: [['muscle', 'name'], ['wp', 'mus']], filter: true, ph: 'e.g. Chest' }), VIA_F, EQUIP_F,
    // 📶 how hard it is
    f('level', 'Level', '📶', 'select', { o: ['Beginner', 'Intermediate', 'Advanced'], none: '—', opt: true, filter: true }),
    // 🔁 how you usually do it (the workout plan can still set its own for a day)
    SETS_F, REPS_F, f('rest', 'Rest between sets', '⏸️', 'number', { opt: true, ph: 'Seconds, e.g. 60', fmt: (v) => (+v ? `${+v} s` : '—') }),
    // 🗒️ a new one starts from the notes template (EXER_NOTES): how to do it, tips, common mistakes
    f('notes', 'Details', '🗒️', 'text', { para: true, opt: true, ph: 'How to do it, tips, common mistakes' }),
    IN_PLAN_F], sort: 'name', asc: true, unique: 'name',
    // the add / edit form in two boxes: what it is, and how you do it
    sections: [
      ['📝 Main', ['name', 'mus', 'photo', 'via', 'equip', 'level']],
      ['ℹ️ Info', ['sets', 'reps', 'rest', 'notes']],
    ] },
  muscle: { f: [f('name', 'Muscle', '💪'), f('parent', 'Part of', '↳', 'ref', { ref: 'muscle', rl: (r) => r.name, none: '— (a main muscle)', opt: true, noCol: true, noShow: true }), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true },
  // one exercise of the plan: its day, which of that day's muscle targets it works (the targets themselves are set per
  // day, in `wpDays`), then sets × reps, rest between sets and / or a duration
  wp: { f: [
    f('day', 'Day', '📆', 'select', { o: [...DAYS, EVERY_DAY, COOL_DOWN] }),
    f('phase', 'Workout type', '🏷️', 'select', { o: WORKOUT_PHASES, filter: true }),
    f('mus', 'Muscle', '💪', 'combo', { opt: true, o: MUSCLES, from: [['muscle', 'name'], ['wp', 'mus']], filter: true, ph: 'e.g. Chest', needWhen: (fd) => ![EVERY_DAY, COOL_DOWN].includes(String(fd.get('day'))) }),
    // what kind of exercise: a physical (gym / bodyweight) one, a yoga pose, or something else (e.g. a run, a sport)
    f('etype', 'Exercise type', '🧩', 'select', { o: EX_TYPES, filter: true, inline: true }),
    f('ex', 'Exercise', '🏋️', 'combo', { from: [['exer', 'name', '💪 Physical exercise'], ['yoga', 'name', '🧘 Yoga'], ['wp', 'ex']], logoFrom: ['exer', 'name', 'photo'], ph: 'e.g. Flat bench press, Tree pose' }), { ...VIA_F, hideWhen: ['etype', ['Yoga', 'Other']] }, { ...EQUIP_F, hideWhen: ['etype', ['Yoga', 'Other']] }, f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), SETS_F, REPS_F,
    f('rest', 'Rest between sets', '⏸️', 'number', { opt: true, ph: 'Seconds, e.g. 60', fmt: (v) => (+v ? `${+v} s` : '—') }),
    f('dur', 'Duration', '⏱️', 'number', { opt: true, ph: 'Minutes, e.g. 20', fmt: fmtMins }), f('notes', 'Notes', '🗒️'),
  ], sort: 'day', asc: true, name: 'ex' },
  wl: { f: [f('date', 'Date', '📅', 'date'), f('ex', 'Exercise', '🏋️'), SETS_F, REPS_F, f('min', 'Minutes', '⏱️', 'number'), f('notes', 'Notes', '🗒️')], sort: 'date' },
  chk: { f: [f('name', 'Checkup', '🩺'), f('date', 'Date', '📅', 'date'), f('doc', 'Doctor / clinic', '🏥', 'text', { opt: true }), f('notes', 'Notes', '🗒️')], sort: 'date', done: true, asc: true },

  /* ---------- Work ---------- */
  // Work › Profession / Freelance: one row per client or project
  frl: {
    f: [
      f('client', 'Client / project', '🤝'), f('logo', 'Logo', '🖼️', 'file', { img: true, opt: true }),
      f('prof', 'Profession / service', '🧑‍💻', 'combo', { ph: 'e.g. Graphic design, Consulting, Tutoring', from: [['frl', 'prof']] }),
      f('plat', 'Platform', '🌐', 'combo', { opt: true, o: ['Direct', 'Upwork', 'Fiverr', 'Freelancer', 'Toptal', 'LinkedIn', 'Referral', 'Other'], from: [['frl', 'plat']], ph: 'Where the work came from' }),
      f('rtype', 'Charged', '🧾', 'select', { o: ['Fixed price', 'Per hour', 'Per day', 'Monthly retainer'] }),
      f('rate', 'Rate / price', '💵', 'number', { m: true, opt: true }),
      f('start', 'Started on', '📅', 'date', { blank: true }), f('due', 'Due / ended on', '⏳', 'date', { blank: true }),
      f('status', 'Status', '🔖', 'select', { o: ['Lead', 'Ongoing', 'Completed', 'Paused', 'Cancelled'], filter: true, inline: true }),
      f('earned', 'Earned so far', '💰', 'number', { m: true, opt: true }),
      f('paid', 'Payment', '💳', 'select', { o: ['Unpaid', 'Partly paid', 'Paid'], filter: true, inline: true }),
      f('url', 'Link', '🔗', 'text', { opt: true, web: true, ph: 'Contract, profile or project link' }), f('notes', 'Notes', '🗒️'),
    ],
    sort: 'start',
  },
  biz: {
    f: [
      f('name', 'Business name', '🏢'), f('logo', 'Logo', '🖼️', 'file', { img: true, opt: true }),
      f('role', 'Your role', '👤', 'select', { o: ['Founder', 'Co-founder', 'Owner', 'Partner', 'Director', 'Investor'], none: 'Select…' }),
      f('stake', 'Ownership (%)', '📊', 'number', { opt: true, ph: '0–100' }),
      f('partners', 'Partners / co-founders', '🤝', 'chips', { opt: true, from: [['biz', 'partners'], ['con', 'name']], ph: 'Search contacts or type a name' }),
      f('status', 'Status', '🔖', 'select', { o: ['Idea', 'Active', 'Paused', 'Closed', 'Sold'], filter: true }),
      f('brief', 'Business brief', '📝', 'text', { para: true, opt: true, ph: 'A short description of the business' }),
      f('start', 'Started on', '🚀', 'date', { blank: true }), f('end', 'Closed / sold on', '🏁', 'date', { blank: true }),
      f('invest', 'Money invested', '💵', 'number', { m: true, opt: true }),
      f('bank', 'Business bank account', '🏦', 'ref', { ref: 'bank', rimg: 'logo', rl: (r) => `${r.bank} ${r.acc ? '••' + String(r.acc).slice(-4) : ''}`.trim(), none: 'No bank account' }),
      f('notes', 'Notes', '🗒️'),
    ],
    sort: 'start',
  },
  // the company is picked from Lists › Vendors (a new name is added there when the job is saved)
  wk: { f: [f('company', 'Company', '🏢', 'combo', { ph: 'Search your vendors, or type a new company', from: [['ven', 'name', '🏪 Vendor'], ['wk', 'company']], logoFrom: ['ven', 'name', 'logo'] }), f('role', 'Role', '💼', 'combo', { ph: 'Search or type a role', from: DESIG_FROM, create: 'role' }), f('etype', 'Employment type', '🧾', 'select', { o: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance'] }), f('start', 'Start date', '📆', 'date', { blank: true }), f('end', 'End date', '🏁', 'date', { blank: true }), f('sal', 'Monthly salary', '💰', 'number', { m: true, opt: true }), f('loc', 'Location', '📍', 'text', { opt: true }), f('notes', 'Notes', '🗒️')], sort: 'start' },
  jh: { f: [f('company', 'Company', '🏢', 'combo', { ph: 'Search your vendors, or type a new company', from: [['ven', 'name', '🏪 Vendor'], ['wk', 'company']] }), f('role', 'Role', '💼', 'combo', { ph: 'Search or type a role', from: DESIG_FROM, create: 'role' }), f('status', 'Status', '🔖', 'select', { o: ['Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn', 'Accepted'], filter: true, inline: true }), f('city', 'City', '🏙️', 'text', { opt: true }), f('addr', 'Address', '📍', 'text', { opt: true, maps: true, ph: 'Search an address or paste a Google Maps link' }), f('url', 'Job link', '🔗', 'url', { opt: true, web: true, ph: 'Job posting URL' }), f('mode', 'Work mode', '🏠', 'select', { o: ['On-site', 'Hybrid', 'Remote'], filter: true }), f('con', 'Contact', '👤', 'ref', { ref: 'con', rl: (r: any) => [r.name, contactPhoneLabel(r), r.email].filter(Boolean).join(' '), rimg: 'photo', none: '—', opt: true, addNew: 'contact' }), f('hr', 'HR', '👤', 'ref', { ref: 'con', rl: (r: any) => [r.name, contactPhoneLabel(r), r.email].filter(Boolean).join(' '), rimg: 'photo', none: '—', opt: true, addNew: 'contact' }), f('founder', 'Founder', '👤', 'ref', { ref: 'con', rl: (r: any) => [r.name, contactPhoneLabel(r), r.email].filter(Boolean).join(' '), rimg: 'photo', none: '—', opt: true, addNew: 'contact' }), f('emailed', 'Emailed?', '✉️', 'checkbox'), f('applied', 'Job posting applied?', '🔗', 'checkbox'), f('linkedinMsg', 'LinkedIn messaged?', '💼', 'checkbox'), f('videoMsg', 'Video message sent?', '🎥', 'checkbox'), f('called', 'Called?', '📞', 'checkbox'), f('officeReachout', 'Physical office reach out?', '🏢', 'checkbox'), f('notes', 'Notes', '🗒️')], sort: 'company', asc: true },
  prj: { f: [f('title', 'Project', '📁'), f('team', 'Client / Team', '👥', 'text', { opt: true }), f('status', 'Status', '🔖', 'select', { o: ['Not started', 'In progress', 'On hold', 'Done'] }), f('pri', 'Priority', '🚩', 'select', { o: ['High', 'Medium', 'Low'] }), f('due', 'Deadline', '⏳', 'date', { blank: true }), f('notes', 'Notes', '🗒️')], sort: 'due', asc: true },
  tt: {
    f: [
      f('date', 'Date', '📅', 'date'), f('task', 'Name', '📝', 'combo', { ph: 'What did you work on?', from: [['todo', 'text'], ['hab', 'name'], ['crs', 'title'], ['tt', 'task']] }),
      // a Todo task, a habit as "hab:<id>", a course as "crs:<id>" or a schedule activity as "sch:<id>" / "schi:<id>" (archived and "No …" habits aren't offered; one already linked still shows its name)
      f('todoId', 'Linked task / habit / course / schedule', '🔗', 'ref', { ref: 'todo', rl: (r) => r.text, none: 'Not linked', opt: true,
        refExtra: (l) => [...l('hab').filter((h: any) => !h.arch && !/^\s*no\b/i.test(String(h.name || ''))).map((h: any) => [`hab:${h.id}`, `🎯 ${h.name}`] as [string, string]), ...l('crs').map((c: any) => [`crs:${c.id}`, `🎓 ${c.title}`] as [string, string]), ...l('sch').map((r: any) => [`sch:${r.id}`, `🗓️ ${r.title}`] as [string, string]), ...l('schi').map((r: any) => [`schi:${r.id}`, `✨ ${r.title}`] as [string, string])] }),
      f('cat', 'Category', '🏷️', 'select', { vic: PROD_VIC, opts: PROD_OPTS, search: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true, ph: 'e.g. deep work, meeting' }), { ...WORK_F, l: 'Which business or job' }, WCAT_F,
      f('plc', 'Place', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, addNew: 'place', refExtra: ROOM_OPTS }), ROOM_F, f('with', 'With', '👥', 'chips', { opt: true, from: [['con', 'name']], ph: 'Search contacts you were with' }),
      f('start', 'Start', '▶️', 'time', { now: true }), f('end', 'End', '⏹️', 'time'),
      f('mins', 'Duration', '⏱️', 'number', { opt: true, ph: 'Minutes · auto from start / end', fmt: fmtMins }), f('notes', 'Notes', '🗒️'),
    ],
    sort: 'date',
    // the add / edit form in three boxes: what it was, when, and the rest
    sections: [
      ['📝 Main', ['task', 'cat', 'tags', 'work', 'wcat', 'todoId']],
      ['⏱️ Time', ['date', 'start', 'end', 'mins']],
      ['🗂️ Other', ['plc', 'room', 'with', 'notes']],
    ],
  },
  tl: { f: [f('date', 'Date', '📅', 'date'), f('proj', 'Project', '📁'), f('hrs', 'Hours', '⏱️', 'number'), f('notes', 'Notes', '🗒️')], sort: 'date' },
  mt: { f: [f('title', 'Meeting title', '🤝'), f('date', 'Date', '📅', 'date'), f('time', 'Time', '⏰', 'time'), f('who', 'Attendees', '👥', 'text', { opt: true }), f('notes', 'Notes', '🗒️')], sort: 'date', asc: true },
  // Lists › Skills: what you can do (or want to), how well, and where you learned it
  sk: { f: [
    f('title', 'Skill name', '🛠️', 'combo', { opts: ACT_NAMES, oHint: '🧩 Activity list', from: [], ph: 'Pick from your Activity list or type a skill name' }), f('photo', 'Cover', '🖼️', 'file', { img: true, opt: true }), f('stype', 'Skill type', '🏷️', 'select', { o: ['Technical', 'Soft skill', 'Language', 'Tool', 'Creative', 'Sport', 'Certification', 'Other'], filter: true }),
    f('skillGroup', 'Skill group', '🗂️', 'combo', { from: [['sk', 'skillGroup']], opt: true, filter: true, ph: 'Choose or type a group' }),
    f('status', 'Status', '🔖', 'select', { o: ['Want to learn', 'Learning', 'Have it'] }),
    f('start', 'Started on', '🚀', 'date', { blank: true }),
    f('deadline', 'Deadline', '⏳', 'date', { blank: true, opt: true }),
    f('lvl', 'Level', '📶', 'select', { o: ['Beginner', 'Intermediate', 'Advanced', 'Expert'], filter: true }),
    f('respect', 'Respect', '🙏', 'select', { o: ['low', 'high'], none: '—', opt: true, filter: true, inline: true }),
    // the courses, books and videos it was learned from (each lists its skills); a certificate from elsewhere is typed
    f('from', 'Learned from', '📚', 'links', { opt: true, ph: 'Search your courses, books and videos', links: [['crs', 'title', '🎓 Course', 'photo'], ['bk', 'title', '📖 Book', 'photo'], ['video', 'title', '▶️ Video', 'photo']] }),
    f('cert', 'Certificate', '📜', 'text', { opt: true, ph: 'e.g. AWS Cloud Practitioner' }), f('people', 'People good at this', '👥', 'links', { opt: true, filter: true, ph: 'Search contacts good at this skill', links: [['con', 'name', '👤 Contact', 'photo']], linkNew: 'con' }), f('notes', 'Notes', '🗒️'),
    f('goodEnough', 'What does "good enough" look like in 30 days?', '✅', 'text', { para: true, opt: true, noCol: true }),
    f('subSkills', 'sub-skills?', '🧩', 'text', { para: true, opt: true, noCol: true }),
    f('whyWant', 'Why do I want this skill, and what will I do with it?', '💭', 'text', { para: true, opt: true, noCol: true }),
    f('prereq', 'prerequisites?', '📌', 'text', { para: true, opt: true, noCol: true }),
    f('whyNow', 'Why this skill, and why now?', '⏰', 'text', { para: true, opt: true, noCol: true }),
    f('avoidPassive', 'How do I avoid confusing passive watching/reading with execution?', '🏃', 'text', { para: true, opt: true, noCol: true }),
    f('doingFor', 'What I\'m doing it for?', '🎯', 'multi', { o: ['money', 'love', 'survival'], opt: true, filter: true, noCol: true }),
    f('quitPlan', 'What is likely to make me quit, and what will I do when that happens?', '🛑', 'text', { para: true, opt: true, noCol: true }),
    f('timePerDay', 'How much time can I realistically give it each day or week?', '⏱️', 'text', { opt: true, noCol: true }),
  ], sort: 'title', asc: true, unique: 'title',
    // the add / edit form in two boxes: what it is and how far along, then the rest
    sections: [
      ['📝 Main', ['title', 'stype', 'skillGroup', 'photo', 'lvl', 'respect', 'start', 'deadline']],
      ['🗂️ Other', ['status', 'from', 'cert', 'people', 'notes', '__pics']],
      ['🤔 Reflection', ['goodEnough', 'subSkills', 'whyWant', 'prereq', 'whyNow', 'avoidPassive', 'doingFor', 'quitPlan', 'timePerDay']],
    ],
  },

  /* ---------- Relationships ---------- */
  con: {
    // its form's boxes fold (▸ / ▾); adding one, only the first is open, and ⊟ Collapse all / ⊞ Expand all above them
    foldSections: true,
    f: [
      // personal, or a business's (Work) — e.g. a supplier of Owala's Kitchen
      // asked first: personal, professional or both — a professional one belongs to a business (e.g. a supplier of Owala's Kitchen)
      f('name', 'Name', '👤'), // Other: neither (a helpline, a delivery person…): it's listed with personal contacts, with no relation asked
      f('side', 'Personal or professional?', '🧭', 'select', { o: ['Personal', 'Professional', 'Both', 'Other'], filter: true }),
      // one of your businesses (its id: the contact shows in that business's tab) or one of your jobs ("wk:<id>")
      { ...BIZ_F, l: 'Which work', many: true, ic: '🏢', none: '—', rl: (r: any) => `🏢 ${r.name}`, showWhen: ['side', ['Professional', 'Both']], refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
      // 🧩 their business area(s) / department (a business area's page lists them under Team)
      f('wcat', 'Assigned to', '🧩', 'ref', { ref: 'wcat', rl: (r: any) => `${r.icon ? r.icon + ' ' : ''}${r.name}`, none: '—', opt: true, many: true, search: true, showWhen: ['side', ['Professional', 'Both']] as [string, string[]] }),
      f('bizRel', 'Professional Relationship', '💼', 'chips', { o: ['Lead', 'Customer', 'Vendor', 'Team', 'Operator', 'Competitor', 'Broker', 'Other'], ph: 'Select one or more professional relationships', noCreate: true, full: true, opt: true, filter: true, showWhen: ['side', ['Personal', 'Professional', 'Both']], needWhen: (fd) => ['Professional', 'Both'].includes(String(fd.get('side') || '')) }),
      f('teamStatus', 'Team status', '👥', 'select', { o: ['Active', 'Applicant', 'Left'], default: 'Active', filter: true, showWhen: ['bizRel', ['Team']] }),
      // 🎯 where a lead is (Relationships › Leads › 📋 Board has a column for each)
      f('lstat', 'Lead status', '🎯', 'select', { o: CON_LEAD_STATUS, none: '—', opt: true, filter: true, showWhen: ['bizRel', ['Lead']], vic: (_l, v) => leadIc(v) }),
      // "Add in budget?": someone you pay for work gets a budget item; staff with a designation use the designation as the budget item instead of their name
      f('inBud', 'Add in budget?', '💰', 'checkbox', { noShow: true, showWhen: ['side', ['Professional', 'Both']] }),
      f('budCost', 'Pay', '💵', 'number', { m: true, opt: true, noCol: true, noShow: true, ph: 'e.g. 20000', showWhen: ['inBud', ['on']] }),
      f('budRec', 'Paid', '🔁', 'select', { o: RECUR, noCol: true, noShow: true, showWhen: ['inBud', ['on']] }),
      f('nick', 'Nickname', '😊', 'text', { opt: true, ph: 'What you call them' }),
      f('grateful', 'Grateful for', '🙏', 'text', { para: true, opt: true, noCol: true, ph: 'What you’re grateful to them for' }),
      f('admire', 'Admire?', '⭐', 'checkbox', { opt: true, filter: true }),
      f('photo', 'Profile photo', '🖼️', 'file', { img: true, opt: true, avatar: true, crop: 1 }),
      f('gender', 'Gender', '⚧️', 'select', { last: 2, o: ['Male', 'Female', 'Non-binary', 'Other', 'Prefer not to say'], none: 'Select…' }),
      f('rel', 'Personal relation', '🤝', 'chips', { opts: (l) => relCatValues(l, 'Personal'), vic: relCatIcon, oHint: 'Relationship categories', opt: true, noCreate: true, ph: 'Choose relations set up in Settings › Personal', full: true, showWhen: ['side', ['Personal', 'Both']] }),
      f('close', 'Closeness', '💞', 'select', { o: ['Close', 'Not so close'], none: 'Select…', opt: true, filter: true }),
      // their children among your contacts (a new name adds them as a contact): drawn in the 🌳 Hierarchy view
      f('fatherOf', 'Father of', '👨', 'links', { opt: true, noCol: true, links: [['con', 'name', '👤 Contact', 'photo']], linkNew: 'con', ph: 'Search contacts, or type a new name', hideWhen: ['gender', ['Female']] }),
      f('motherOf', 'Mother of', '👩', 'links', { opt: true, noCol: true, links: [['con', 'name', '👤 Contact', 'photo']], linkNew: 'con', ph: 'Search contacts, or type a new name', hideWhen: ['gender', ['Male']] }),
      // the other way round: their parents (a woman is the mother, anyone else the father)
      f('childOf', 'Son / daughter of', '🧒', 'links', { opt: true, noCol: true, links: [['con', 'name', '👤 Contact', 'photo']], linkNew: 'con', ph: 'Search their parents, or type a new name' }),
      // their husband or wife, drawn beside them in the tree (whether or not they have children)
      f('spouse', 'Married to', '💍', 'links', { opt: true, noCol: true, links: [['con', 'name', '👤 Contact', 'photo']], linkNew: 'con', ph: 'Search contacts, or type a new name' }),
      // siblings share parents in the tree (or are drawn together when no parent is known)
      f('sibOf', 'Brother / sister of', '👫', 'links', { opt: true, noCol: true, links: [['con', 'name', '👤 Contact', 'photo']], linkNew: 'con', ph: 'Search their brothers and sisters, or type a new name' }),
      f('phone', 'Phone', '📞', 'phone', { sec: '📞 Contact info', filter: true }),
      f('phone2', 'Secondary phone', '☎️', 'phone', { cc: 'cc2', opt: true, filter: true }),
      f('email', 'Email', '✉️', 'email'),
      f('bplace', 'Born in', '📍', 'text', { sec: '🍼 Born in', opt: true, maps: true, noCol: true, ph: 'Search the town or city — fills in the country, state and city' }), f('bcountry', 'Born in (country)', '🌍', 'combo', { opt: true, o: COUNTRIES, ph: 'Search countries' }),
      f('bstate', 'Born in (state)', '🗺️', 'combo', { opt: true, o: INDIAN_STATES, ph: 'Search or type a state' }),
      f('bcity', 'Born in (city)', '🏙️', 'combo', { opt: true, oBy: ['bstate', INDIAN_CITIES], ph: 'Type a city' }),
      f('addr', 'Current living address', '🏠', 'text', { sec: '🏠 Living in', opt: true, maps: true, ph: 'Search or enter the current address — fills in the country, state and city' }),
      f('lcountry', 'Living in (country)', '🌍', 'combo', { opt: true, o: COUNTRIES, ph: 'Search countries' }),
      f('lstate', 'Living in (state)', '🗺️', 'combo', { opt: true, o: INDIAN_STATES, ph: 'Search or type a state' }),
      f('lcity', 'Living in (city)', '🏙️', 'combo', { opt: true, oBy: ['lstate', INDIAN_CITIES], ph: 'Type a city' }),
      f('bday', 'Birthday', '🎂', 'date', { sec: '📅 Dates & meetings', blank: true }),
      f('anniv', 'Marriage anniversary', '💍', 'date', { blank: true }),
      f('metOnline', 'First met online date', '🌐', 'date', { blank: true, opt: true }), f('met', 'First met in person date', '👋', 'date', { blank: true, opt: true }), f('known', 'Known since', '📆', 'text', { derive: knownSince, opt: true }), f('metAt', 'Met first at', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, addNew: 'place' }), f('via', 'Met reference of', '🧑‍🤝‍🧑', 'ref', { ref: 'con', rl: (r) => r.name, rimg: 'photo', none: '—', opt: true, addNew: 'contact' }),
      f('meetSource', 'Meet source', '🤝', 'select', { o: ['Person', 'Organization', 'Random'], none: '—', opt: true, filter: true }),
      f('meetOrg', 'Which organization?', '🏢', 'ref', {
        ref: 'ven', rl: (r) => r.name, rimg: 'logo', search: true, addNew: 'organization',
        none: 'Select an organization…', opt: true, showWhen: ['meetSource', ['Organization']],
        needWhen: (fd) => fd.get('meetSource') === 'Organization',
      }),
      f('last', 'Last spoke', '🕒', 'date', { blank: true }), f('followEvery', 'Stay in touch', '📞', 'select', { o: ['Every week', 'Every 2 weeks', 'Every month', 'Every 3 months', 'Every 6 months', 'Every year'], none: '—', opt: true, filter: true, noCol: true, hide: true }), f('followOn', 'Follow up on', '📌', 'date', { blank: true, opt: true }),
      f('died', 'Death anniversary', '🕊️', 'date', { blank: true }),
      f('arch', 'Archived', '🗄️', 'checkbox', { opt: true, noCol: true, noShow: true, mini: true }),
      f('edu', 'School / college', '🏫', 'links', { sec: 'Other info', last: 3, opt: true, noCol: true, ph: 'Search your institutes, or type a new one', links: [['edu', 'name', '🏫 Institute', 'photo']], linkNew: 'edu' }),
      f('skills', 'Skills', '🛠️', 'links', { sec: 'Other info', last: 3, opt: true, ph: 'Search your skills list', links: [['sk', 'title', '🛠️ Skill', 'photo']], linkNew: 'sk' }),
      // several designations allowed (e.g. Chef and Manager); older rows saved one as plain text
      f('desig', 'Designation', '💼', 'chips', { last: 4, opt: true, ph: 'Search or type designations', from: DESIG_FROM, create: 'designation' }),
      // where they work or what they're connected with, from Lists › Vendors (a new name adds a vendor)
      f('org', 'Organization (works in / related to)', '🏢', 'links', { opt: true, filter: true, links: [['ven', 'name', '🏪 Vendor', 'logo']], linkNew: 'ven', ph: 'Search your vendors, or type a new name' }),
      f('langs', 'Languages spoken', '🗣️', 'chips', { last: 1, opt: true, o: LANGUAGES, from: [['con', 'langs']], ph: 'Search or add a language' }),
      // your own labels (e.g. #school, #gym, #wedding-guest); ones used on other contacts are suggested
      f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true, ph: 'Type a tag and press Enter, e.g. school, gym' }),
      // shown as buttons in their own 🌐 Social column, not each as a column of its own
      f('li', 'LinkedIn', '💼', 'text', { sec: '🌐 Social media', opt: true, noShow: true, ph: 'Username or profile link', link: { tpl: 'https://www.linkedin.com/in/{v}', from: /linkedin\.com\/in\/([^/?#]+)/i } }),
      f('ig', 'Instagram', '📸', 'text', { opt: true, noShow: true, ph: 'Username or profile link', link: { tpl: 'https://www.instagram.com/{v}', from: /instagram\.com\/([^/?#]+)/i } }),
      f('x', 'X', '𝕏', 'text', { opt: true, noShow: true, ph: 'Username or profile link', link: { tpl: 'https://x.com/{v}', from: /(?:x|twitter)\.com\/([^/?#]+)/i } }),
      f('fb', 'Facebook', '📘', 'text', { opt: true, noShow: true, ph: 'Username or profile link', link: { tpl: 'https://www.facebook.com/{v}', from: /facebook\.com\/([^/?#]+)/i } }),
      f('yt', 'YouTube', '▶️', 'text', { opt: true, noShow: true, ph: 'Channel handle or link', link: { tpl: 'https://www.youtube.com/@{v}', from: /youtube\.com\/@?([^/?#]+)/i } }),
      f('notes', 'Notes', '🗒️'),
    ],
    workSections: [
      ['Main', ['name', 'side', 'biz', 'bizRel', 'teamStatus', 'lstat', 'photo', 'admire', 'phone', 'phone2', 'email', 'org', 'desig']],
      ['Work & follow-up', [ 'inBud', 'budCost', 'budRec', 'skills', 'metOnline', 'met', 'known', 'metAt', 'via', 'meetSource', 'meetOrg', 'last', 'followEvery', 'followOn']],
      ['Other details', ['li', 'tags', 'notes', '__pics']],
      ['Personal & family (optional)', ['nick', 'gender', 'rel', 'close', 'fatherOf', 'motherOf', 'childOf', 'spouse', 'sibOf', 'grateful', 'admire', 'bplace', 'bcountry', 'bstate', 'bcity', 'addr', 'lcountry', 'lstate', 'lcity', 'bday', 'anniv', 'died', 'edu', 'langs', 'ig', 'x', 'fb', 'yt']],
    ],
    sort: 'name',
    asc: true,
  },

  /* ---------- Goals: what you're aiming for or working to finish, long term or with a deadline; a goal can sit under another (Part of) ---------- */
  goal: {
    f: [
      f('title', 'Name', '🏔️', 'text', { wide: true, ph: 'What you want to achieve or finish' }),
      f('kind', 'Type', '🏷️', 'select', { o: ['Todo', 'Goal', 'Unassigned'], none: 'Unassigned', opt: false, filter: true }),
      // like a budget: personal, work, or both; a work one says which of your businesses or jobs ("wk:<id>" for a job)
      f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
      { ...BIZ_F, l: 'Which job or business', many: true, search: true, ph: 'Search your businesses and jobs', noCol: false, filter: true, none: '—', showWhen: ['share', ['Work', 'Both']], refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
      f('parent', 'Part of', '↳', 'ref', { ref: 'goal', rl: (r) => `🏔️ ${r.title}`, none: '— (on its own)', opt: true, noCol: true, noShow: true }),
      f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true }),
      RELATED_F,
      // a work goal uses your business areas instead of a life area
      f('area', 'Life area', '🧭', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', opt: true, filter: true, hideWhen: ['share', ['Work']] }),
      { ...WCAT_F, showWhen: ['share', ['Work', 'Both']] as [string, string[]] },
      // 📍 where it happens (a place, or a room of one)
      f('plc', 'Place at', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, addNew: 'place', noCol: true, refExtra: PLACE_AT_OPTS }),
      f('horizon', 'Time horizon', '🔭', 'select', { o: TIME_HORIZONS, none: '—', opt: true, filter: true }),
      f('start', 'Start date', '▶️', 'date', { blank: true, opt: true }),
      f('by', 'Target date / deadline', '🎯', 'date', { blank: true }),
      // ⏰ its deadline's time, and when you'll work on it (a block in the schedule's Day view); End time is the deadline
      // time until you change it yourself
      f('byT', 'Deadline time', '⏰', 'time', { opt: true }),
      f('from', 'Start time', '🕘', 'time', { opt: true }),
      // (🕔 End time is no longer asked: the deadline time is when it ends; what was saved stays)
      f('to', 'End time', '🕔', 'time', { opt: true, hide: true, noCol: true, noShow: true }),
      f('why', 'Vision / purpose — why it matters', '💭', 'text', { para: true, ph: 'What it gives you, and why you want it' }),
      // (📏 Done when… is no longer asked or shown; what was saved stays)
      f('measure', 'Done when…', '📏', 'text', { opt: true, hide: true, noCol: true, noShow: true }),
      GOAL_TODO_DELEG_F,
      f('tags', 'Tags', '🔖', 'tags', { opt: true, noCol: true, noShow: true, ph: 'e.g. fitness, milestones' }),
      f('steps', 'Sub goals/todo', '🪜', 'checklist', { opt: true, stepSchedule: true }),
      f('important', 'Important?', '📌', 'checkbox'),
      f('urgent', 'Urgent?', '🚨', 'checkbox'),
      f('status', 'Status', '🔖', 'select', { o: TODO_STATUS, inline: true, filter: true }),
      f('notes', 'Notes', '🗒️'),
    ],
    sort: 'by', asc: true,
    // the add / edit form in three boxes: what it is, when and how pressing, and the rest
    sections: [
      ['📝 Main', ['title', 'photo', 'why', 'kind', 'steps', '§ 🧭 Area', 'share', 'biz', 'area', 'wcat', 'parent', 'plc']],
      ['⏱️ Time & priority', ['status', 'horizon', '§ ▶️ Start', 'start', 'from', '§ 🎯 Deadline', 'by', 'byT', '§ ⚡ Priority', 'important', 'urgent']],
      ['🗂️ Others', ['deleg', 'tags', 'measure', 'rel', '__pics', 'notes']],
    ],
  },

  /* ---------- Todo / Calendar / Schedule ---------- */
  todo: { f: [f('text', 'Task', '✅', 'text', { wide: true, ph: 'What do you need to do?' }), f('plc', 'Place at', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, addNew: 'place', refExtra: PLACE_AT_OPTS }), ROOM_F, f('from', 'Start time', '🕘', 'time', { opt: true }), f('to', 'End time', '🕔', 'time', { opt: true, hide: true, noCol: true, noShow: true }), f('isSch', 'Also in current schedule?', '🗓️', 'checkbox'), f('why', 'Vision / purpose — why it matters', '💭', 'text', { ph: 'Why it matters, e.g. to stay healthy' }), f('tags', 'Tags', '🔖', 'tags', { opt: true, ph: 'e.g. errands, deep work', filter: true }), f('goal', 'Towards goal', '🏔️', 'ref', { ref: 'goal', rl: (r) => `🏔️ ${r.title}`, none: '—', opt: true, filter: true }), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true, bare: true }), f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }), RELATED_F, f('parent', 'Sub-task of', '↳', 'ref', { ref: 'todo', rl: (r) => r.text, none: '— (a main task)', opt: true, noCol: true, noShow: true }), GOAL_TODO_DELEG_F, f('cat', 'Life area', '🧭', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', labelWhen: ['share', ['Work'], 'Category'] }), WORK_F, WCAT_F, f('start', 'Start date', '▶️', 'date', { blank: true, opt: true }), f('due', 'Target date / deadline', '🎯', 'date'), f('dueT', 'Deadline time', '⏰', 'time', { opt: true }), TOD_F('dueT'), f('left', 'Time left', '⌛', 'text', { derive: todoLeft }), f('dur', 'Duration', '⏱️', 'number', { opt: true, ph: 'Minutes, e.g. 30', fmt: fmtMins }), f('important', 'Important?', '📌', 'checkbox'), f('urgent', 'Urgent?', '🚨', 'checkbox'), f('horizon', 'Time horizon', '🔭', 'select', { o: TIME_HORIZONS, none: '—', opt: true, filter: true }), f('status', 'Status', '🔖', 'select', { o: TODO_STATUS, inline: true }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'due', asc: true,
    // the add / edit form in three boxes, like a goal's
    sections: [
      ['📝 Main', ['text', 'why', 'goal', '§ 🧭 Area', 'share', 'cat', 'work', 'wcat', 'parent', 'plc', 'room']],
      ['⏱️ Time & priority', ['status', 'horizon', '§ ▶️ Start', 'start', 'from', '§ 🎯 Deadline', 'due', 'dueT', 'dur', 'left', 'tod', '§ ⚡ Priority', 'important', 'urgent', 'isSch']],
      ['🗂️ Others', ['deleg', 'tags', 'rel', 'photo', '__pics', 'notes']],
    ],
  },
  // 👤 / 💼 what it's for: personal, or one of your businesses / jobs (so each mode's calendar shows its own)
  ev: { f: [f('share', 'It’s for', '👥', 'select', { o: ['Personal', 'Work'], filter: true }),
    { ...BIZ_F, l: 'Which business / job', many: true, showWhen: ['share', ['Work']], refExtra: (l) => l('wk').filter((j: any) => !j.end || j.end >= new Date().toISOString().slice(0, 10)).map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
    f('kind', 'Type', '🧩', 'select', { o: ['Event', 'Festival'], filter: true }), f('title', 'Name', '📌'), f('date', 'Date', '📅', 'date'),
    f('rec', 'Repeats', '🔁', 'select', { o: ['Once', ...REPEAT] }), f('time', 'Start time', '⏰', 'time', { opt: true }), f('end', 'End time', '🕔', 'time', { opt: true }), TOD_F('time'), f('content', 'Marketing content', '📣', 'checkbox'),
    // 🔖 still to come, or it happened (✅ Done) or didn't (❌ Missed); set on the event's page too
    f('status', 'Status', '🔖', 'select', { o: EV_STATUS, inline: true, filter: true }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'date', asc: true },
  // 👥 Related to (personal, a business's, or both) and ⏳ a duration, as the Ideal schedule has
  sch: { f: [IDEAL_F(['title'], false), ...SIDE_F(), ...SCH_F.slice(0, -3).flatMap((x) => (x.n === 'to' ? [x, MIN_DUR_F] : [x])), f('isHab', 'Also a habit?', '🎯', 'checkbox'), f('isTodo', 'Also a todo?', '✅', 'checkbox'), ...SCH_F.slice(-3)].flatMap(withSteps('sch')), sort: 'from', asc: true,
    // the add / edit form in four boxes: what it is, when, its sub-activities, and the rest
    sections: [
      ['📝 Main', ['ideal', 'title', 'share', 'biz', 'photo', 'why', 'cat', 'wcat', 'deleg']],
      ['⏱️ Time', ['rec', 'mby', 'mnth', 'mwd', 'days', 'start', 'from', 'to', 'minDur', 'tod']],
      ['☑️ Sub-activities', ['stepsOf', 'sub']],
      ['🗂️ Other', ['notes', '__pics', 'plc', 'room', 'sound', 'uses', 'isHab', 'isTodo', 'moreInfo']],
    ],
  },
  hab: { f: [f('isBud', 'Make it a budget also?', '💰', 'checkbox', { last: true }), f('cost', 'Cost each time', '💵', 'number', { m: true, opt: true, showWhen: ['isBud', ['on']], noCol: true }), IDEAL_F(), ...SIDE_F(), f('name', 'Name', '🎯', 'combo', { opts: ACT_NAMES, oHint: '🧩 Activity list', from: [], ph: 'Pick from your Activity list or type a habit name' }), f('why', 'Why', '💭', 'text', { noCol: true, ph: 'To… e.g. stay calm' }), f('plc', 'Places', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, many: true, search: true, addNew: 'place', noCol: true, refExtra: ROOM_OPTS }), ROOM_F, { ...ACTIVITY_USING, noCol: true }, f('notes', 'Notes / description', '🗒️', 'text', { opt: true, ph: 'Add details about this habit' }), f('parent', 'Sub-habit of', '↳', 'ref', { ref: 'hab', rl: (r) => r.name, none: '— (a main habit)', opt: true, noCol: true, noShow: true }), DELEG_F, ...REPEAT_F.filter((field) => field.n !== 'rec'), f('rec', 'Repeats', '🔁', 'multi', { o: REPEAT }), f('from', 'Start time', '🕘', 'time', { opt: true }), f('to', 'End time', '🕔', 'time', { opt: true, sameAs: ['toSame', 'from'] }), f('toSame', 'Same as start time', '🟰', 'checkbox', { noCol: true, noShow: true }), f('todSet', 'Time of day', '🕰️', 'multi', { o: TIMES_OF_DAY, opt: true, noCol: true, noShow: true, todOf: ['from', 'to'] }), MIN_DUR_F, f('idealDur', 'Ideal duration', '⏳', 'number', { opt: true, noCol: true, ph: 'Minutes, e.g. 30', fmt: fmtMins }), { ...TOD_F('from'), t: 'multi', derive: (r) => habTimes(r), profileDerive: (r, profile) => habTimes(r, profile?.dayHorizon) },
    // 🔗 habit stacking: done right after / before another habit, or an activity of your Ideal or Current schedule
    ...(['after', 'before'] as const).map((n) => f(n, n === 'after' ? 'After' : 'Before', n === 'after' ? '⏮️' : '⏭️', 'combo', { opt: true, noCol: true, from: [['hab', 'name', '🎯 Habit'], ['schi', 'title', '✨ Ideal schedule'], ['sch', 'title', '🗓️ Current schedule']], logoFrom: ['hab', 'name', 'photo'], ph: n === 'after' ? 'Right after… e.g. Brushing teeth' : 'Right before… e.g. Breakfast' })),
    f('cat', 'Category', '🧩', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—' }), { ...WORK_F, l: 'Which business or job', opt: true }, WCAT_F, f('isSch', 'Also in current schedule?', '🗓️', 'checkbox'), f('arch', 'Archived', '🗄️', 'checkbox', { addHide: true }),
    // 🧱 "Is it a problem also?": ticked, the habit is in Lists › Problems too (e.g. a No habit you want to stop)
    f('isProb', 'Is it a problem also?', '🧱', 'checkbox', { noCol: true, noShow: true })],
    // the add / edit form in four boxes: what it is, more about it, when, and the rest
    sections: [
      ['📝 Main', ['name', 'isBud', 'cost', 'isProb', 'ideal', 'share', 'biz', 'why']],
      ['ℹ️ More info', ['photo', 'deleg', 'cat', 'work', 'wcat', 'plc', 'room', 'uses']],
      ['⏱️ Time', ['rec', 'mby', 'mnth', 'mwd', 'days', 'start', 'from', 'to', 'toSame', 'todSet', 'tod', 'minDur', 'idealDur', 'after', 'before']],
      ['🗂️ Other', ['__pics', 'notes', 'parent', 'isSch', 'arch']],
    ],
  },
  // the ideal schedule has the current one's fields, plus a minimum duration after the end time
  // ideal schedule: also which business an activity is for (blank = personal), each business has its own tab
  // (picked first: a business's activity is Work, so it asks the work category instead of the life area)
  // asked first: Related to Personal / Work / Both, then which business(es)
  schi: { f: [...SIDE_F(), ...SCH_F.flatMap((x) => (x.n === 'to' ? [x, MIN_DUR_F] : x.n === 'wcat' ? [{ ...x, showWhen: ['share', ['Work', 'Both']] as [string, string[]] }] : x.n === 'sub' ? [f('isHab', 'Track it as a habit also?', '🎯', 'checkbox', { noCol: true }), x] : [x]))].flatMap(withSteps('schi')), sort: 'from', asc: true,
    // the add / edit form in four boxes: what it is, when, its sub-activities, and the rest
    sections: [
      ['📝 Main', ['title', 'share', 'biz', 'photo', 'why', 'cat', 'wcat', 'deleg']],
      ['⏱️ Time', ['rec', 'mby', 'mnth', 'mwd', 'days', 'start', 'from', 'to', 'minDur', 'tod']],
      ['☑️ Sub-activities', ['stepsOf', 'sub']],
      ['🗂️ Other', ['notes', '__pics', 'plc', 'room', 'sound', 'uses', 'isHab', 'moreInfo']],
    ],
  },

  act: { f: [...SIDE_F(), f('name', 'Name', '🧩'), ...SCH_F.filter((field) => ['rec', 'days', 'start', 'mby', 'mnth', 'mwd', 'cat', 'plc', 'deleg', 'uses', 'why', 'notes'].includes(field.n)), MIN_DUR_F], sort: 'name', asc: true },

  /* ---------- Docs ---------- */
  // any other document: insurance policy, rent agreement, warranty card, certificates…
  cdoc: { f: [f('title', 'Document name', '📄'), f('dtype', 'Type', '🗂️', 'combo', { hide: true, opt: true, from: [['cdoc', 'dtype']] }), f('gov', 'Government document? (GST, company PAN, licences…)', '🏛️', 'checkbox', { opt: true, noCol: true, workOnly: true }), f('no', 'Document number', '🔢', 'text', { opt: true, mask: 1 }), f('by', 'Issued by', '🏛️', 'text', { opt: true }), f('issue', 'Issue date', '📆', 'date', { blank: true }), f('expd', 'Expiry date', '⌛', 'date', { blank: true }), ...READY_F, DOC_LINK_F, ...DOC_FILES(), f('tags', 'Tags', '🔖', 'tags', { opt: true, ph: 'e.g. car, home' }), ...SIDE_F().map((x) => (x.n === 'biz' ? { ...x, l: 'Which business / job', refExtra: (l: (k: string) => any[]) => l('wk').map((w: any) => [`wk:${w.id}`, jobLabel(w)] as [string, string]) } : x)), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')], sort: 'title', asc: true },
  adh: { f: [f('no', 'Aadhaar number', '🆔', 'text', { mask: 1, p: '[0-9]{12}', ph: '12 digits' }), ...READY_F, DOC_LINK_F, ...DOC_FILES('adh'), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')], name: 'no' },
  pan: { f: [f('no', 'PAN number', '💳', 'text', { mask: 1, up: true, p: '[A-Za-z]{5}[0-9]{4}[A-Za-z]', ph: 'ABCDE1234F' }), ...READY_F, DOC_LINK_F, ...DOC_FILES('pan'), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')], name: 'no' },
  vid: { f: [f('no', 'Voter ID number', '🗳️', 'text', { mask: 1, up: true, p: '[A-Za-z]{3}[0-9]{7}', ph: 'ABC1234567' }), f('place', 'Constituency', '🏛️', 'text', { opt: true, hide: true }), ...READY_F, DOC_LINK_F, ...DOC_FILES('vid'), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')] },
  bcert: { f: [f('no', 'Registration number', '🔢', 'text', { opt: true }), f('bplace', 'Place of birth', '🏥', 'text', { opt: true }), f('by', 'Issued by', '🏛️', 'text', { opt: true }), ...READY_F, DOC_LINK_F, ...DOC_FILES(), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')], name: 'no' },
  dlc: { f: [f('kind', 'Licence type', '📑', 'select', { o: ['Driving Licence', 'Learner’s Licence (LL)'] }), f('no', 'Licence number', '🪪', 'text', { mask: 1, up: true, opt: true }), f('cls', 'Vehicle class', '🚗', 'select', { o: ['LMV (Car)', 'MCWG (Motorcycle with gear)', 'MCWOG (Motorcycle without gear)', 'HMV (Heavy)', 'Other'] }), f('issue', 'Issue date', '📆', 'date', { blank: true }), f('valid', 'Valid till', '⌛', 'date', { blank: true }), f('rto', 'Issuing RTO', '🏢', 'text', { opt: true }), ...READY_F, DOC_LINK_F, ...DOC_FILES('dlc'), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')] },
  psp: { f: [f('no', 'Passport number', '🛂', 'text', { mask: 1, up: true, p: '[A-Za-z][0-9]{7}', ph: 'A1234567' }), f('issue', 'Issue date', '📆', 'date', { blank: true }), f('expd', 'Expiry date', '⌛', 'date', { blank: true }), f('place', 'Place of issue', '📍', 'text', { opt: true }), ...READY_F, DOC_LINK_F, ...DOC_FILES('psp'), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')], name: 'no' },
  msh: { f: [f('qual', 'Qualification', '🎓', 'select', { o: ['10th (SSC)', '12th (HSC)', 'Diploma', 'Bachelor’s', 'Master’s', 'Doctorate', 'Other'] }), f('board', 'Board / University', '🏫', 'text', { opt: true }), f('year', 'Year of passing', '📅', 'number', { opt: true }), f('score', 'Score (% / CGPA)', '📊', 'text', { opt: true }), f('roll', 'Roll number', '🔢', 'text', { opt: true }), ...READY_F, DOC_LINK_F, ...DOC_FILES(), ...BUD_ASK_F(), DOC_WORD_F(), f('notes', 'Notes', '🗒️')], sort: 'year' },

  /* ---------- Lists ---------- */
  bk: { f: [f('title', 'Book title', '📖'), f('photo', 'Cover', '🖼️', 'file', { img: true, opt: true }), f('author', 'Author', '✍️', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a name' }), f('pages', 'No. of pages', '📄', 'number', { opt: true, ph: 'e.g. 320' }), f('year', 'Year published', '📅', 'number', { opt: true, ph: 'e.g. 2018' }), LANG_F(), f('genre', 'Genre', '🎭', 'select', { o: BOOK_GENRES, none: 'Select genre' }), f('status', 'Status', '🔖', 'select', { o: ['To read', 'Reading', 'Finished'] }), f('doneOn', 'Completed reading on', '🏁', 'date', { blank: true, hideWhen: ['status', ['To read', 'Reading']] }), f('due', 'Due date', '⏳', 'date', { blank: true }), f('notes', 'Notes', '🗒️')], sort: 'title', asc: true },
  mv: { f: [...SIDE_F(), f('title', 'Movie title', '🎬'), f('photo', 'Poster', '🖼️', 'file', { img: true, opt: true }), f('dir', 'Director', '🎥', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a name' }), f('year', 'Year of release', '📅', 'number', { opt: true, ph: 'e.g. 2023' }), f('dur', 'Duration', '⏱️', 'number', { opt: true, ph: 'Minutes, e.g. 150', fmt: (v) => (+v ? `${+v} min (${Math.floor(+v / 60)}h${+v % 60 ? ` ${+v % 60}m` : ''})` : '—') }), LANG_F(), f('genre', 'Genre', '🎭', 'select', { o: MOVIE_GENRES, none: 'Select genre' }), f('url', 'Watching link', '🔗', 'text', { opt: true, web: true, ph: 'Netflix / Prime Video / YouTube link' }), f('status', 'Status', '🔖', 'select', { o: WATCH }), f('notes', 'Notes', '🗒️')], sort: 'title', asc: true },
  // Study › Subjects: what words are filed under
  wsub: { f: [
    f('name', 'Subject', '🎓'),
    f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, crop: 16 / 9 }),
    f('fav', 'Favourite?', '⭐', 'checkbox', { filter: true }),
    f('isSkill', 'Is it skill also?', '🛠️', 'checkbox', { opt: true, filter: true }),
    f('parent', 'Parent subject', '↳', 'ref', { ref: 'wsub', rl: (r) => r.name, none: '— Top-level subject', opt: true, search: true, noCol: true, noShow: true }),
    f('notes', 'Notes', '🗒️'),
  ], sort: 'name', asc: true, unique: 'name' },
  // Sanskrit and Hindi are filled in automatically when left empty, and shown after the word: Funding (वित्तं, अनुदान)
  word: { f: [f('word', 'Word', '🔤'), f('inBudget', WORD_BUDGET_LABEL, '🎯', 'checkbox', { noCol: true }), f('parent', 'Sub-word of', '↳', 'ref', { ref: 'word', rl: (r) => r.word, none: '— (a main word)', opt: true, noCol: true, noShow: true }), f('area', 'Life area', '🧩', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', opt: true, filter: true }), f('prio', 'Priority', '🚩', 'select', { o: ['Must', 'Should', 'Could'], none: '—', opt: true, filter: true, inline: true, ranked: true }),
    // 💪 a word that names a weakness of yours (Lists › Weaknesses lists them; a word tagged "weakness" counts too)
    f('weak', 'Is it a weakness of mine?', '💪', 'checkbox', { filter: true }), f('subj', 'Subjects', '🎓', 'chips', { keepSuggestionsOpen: true, opt: true, filter: true, from: [['wsub', 'name']], logoFrom: ['wsub', 'name', 'photo'], ph: 'Pick or type: Psychology, Marketing…' }),
    // which of the Template tab's templates its 📄 Details sheet starts from (blank: the ⭐ default one)
    f('tpl', 'Template', '📄', 'ref', { ref: 'wtpl', rl: (r) => r.name, none: '— Default template', opt: true, noCol: true }), f('photo', 'Cover photo', '🖼️', 'file', { coverText: true, coverBg: wordCoverBg, img: true, opt: true }), f('sa', 'Sanskrit', '🕉️', 'text', { opt: true, noShow: true, ph: 'Filled in for you when left empty' }), f('hi', 'Hindi', '🇮🇳', 'text', { opt: true, noShow: true, ph: 'Filled in for you when left empty' }), f('meaning', 'Meaning', '📖', 'text', { para: true, opt: true, ph: 'What it means — Shift + Enter for a new line' }), f('pos', 'Part of speech', '🧩', 'select', { o: ['Noun', 'Verb', 'Adjective', 'Adverb', 'Phrase / Idiom', 'Other'], none: '—' }), f('ex', 'Example', '✏️', 'text', { opt: true, ph: 'Use it in a sentence' }), LANG_F({ addHide: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, ph: 'e.g. economics, exam', filter: true }), f('found', 'Where I found it', '📍', 'links', { opt: true, ph: 'Search your books, courses, movies, music, videos…', links: LEARNING_RESOURCES }),
    // what was typed there before it linked to Learning resources (kept, not shown)
    f('src', 'Where I found it (old)', '📍', 'text', { hide: true }), f('date', 'Date learned', '📅', 'date', { addHide: true }), f('status', 'Status', '🔖', 'select', { o: ['Not started', 'Learning', 'Mastered'], addHide: true, inline: true }),
    f('why', 'Why', '💭', 'text', { opt: true, noCol: true }), f('notes', 'Notes', '🗒️', 'text', { para: true, opt: true, noCol: true })], sort: 'word', asc: true, unique: 'word', noScope: true,
    // the add / edit form in two boxes: the word itself, and the rest (🖼️ More photos last)
    sections: [
      ['📝 Main', ['word', 'inBudget', 'parent', 'meaning', 'ex', 'photo']],
      ['🗂️ Other', ['subj', 'area', 'prio', 'tags', 'found', 'pos', 'weak', 'sa', 'hi', 'lang', 'tpl', 'date', 'status', 'why', 'notes', '__pics']],
    ] },
  // 🎤 Study › Fav Music › Fav singers: the singers you love (each shows the songs of theirs in your list)
  sing: { f: [f('name', 'Singer', '🎤', 'combo', { from: [['mus', 'artist'], ['nm', 'name']], ph: 'e.g. Arijit Singh' }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('genre', 'Genres', '🎸', 'multi', { o: ['Pop', 'Rock', 'Hip-Hop / Rap', 'R&B / Soul', 'Electronic / Dance', 'Indie', 'Jazz', 'Blues', 'Classical', 'Country', 'Folk', 'Metal', 'Punk', 'Reggae', 'Latin', 'K-Pop', 'Bollywood', 'Indian Classical', 'Sufi', 'Devotional', 'Lo-fi', 'Soundtrack', 'Other'], opt: true, filter: true }),
    f('lang', 'Languages', '🗣️', 'chips', { opt: true, filter: true, from: [['mus', 'lang'], ['sing', 'lang']], ph: 'e.g. Hindi, Punjabi' }),
    f('country', 'From', '🌍', 'combo', { opt: true, filter: true, from: [['sing', 'country']], ph: 'e.g. India' }),
    f('why', 'Why I love them', '💜', 'text', { para: true, opt: true, ph: 'Their voice, their range, the memories…' }),
    f('url', 'Listen link', '🎧', 'url', { opt: true, ph: 'Spotify / YouTube channel' }),
    f('rank', 'Favourite rank', '🏆', 'number', { opt: true, ph: '1 = most loved' }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }),
    f('notes', 'Notes', '🗒️')], sort: 'rank', asc: true, unique: 'name' },
  mus: { f: [f('title', 'Song', '🎵', 'text', { opt: true }), f('photo', 'Cover art', '🖼️', 'file', { img: true, opt: true }), f('artist', 'Singer', '🎤', 'combo', { ...NOT_MET_PICK, from: [['nm', 'name'], ['mus', 'artist']], ph: 'Search figures or type a singer' }), f('lyr', 'Lyricist', '✍️', 'combo', { ...NOT_MET_PICK, from: [['nm', 'name'], ['mus', 'lyr']], ph: 'Search figures or type a lyricist' }), f('album', 'Album', '💿', 'text', { opt: true }), f('dur', 'Duration', '⏱️', 'text', { opt: true, p: '[0-9]{1,3}:[0-5][0-9]', ph: 'm:ss, e.g. 3:45' }), f('pls', 'Playlists', '📃', 'chips', { opt: true, from: [['mpl', 'name'], ['mus', 'pls']], ph: 'Pick or type a playlist' }), f('genre', 'Genre', '🎸', 'select', { o: MUSIC_GENRES, none: 'Select genre', opt: true, filter: true }), LANG_F(), f('url', 'Listen link', '🔗', 'text', { opt: true, askFirst: true, web: true, ph: 'Spotify / YouTube link' }), // ❤️ a song you love most: the heart by its name (click to switch), and a filter
    f('love', 'Loved?', '❤️', 'checkbox', { yn: ['❤️ Loved', 'Not loved'], filter: true, noCol: true, opt: true, hide: true, noShow: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true, ph: 'e.g. workout, rainy day, road trip' }),
    f('notes', 'Notes', '🗒️')], sort: 'title', asc: true },
  crs: {
    f: [
      f('title', 'Course', '🎓'), f('photo', 'Cover', '🖼️', 'file', { img: true, opt: true }),
      // 📂 a module is a course row under its course (added from the course's ↳＋ Module); videos go in either
      f('parent', 'Module of', '📂', 'ref', { ref: 'crs', rl: (r) => r.title, none: '— (a course)', opt: true, noCol: true, noShow: true }),
      f('plat', 'Platform', '🏫', 'combo', { opt: true, o: ['Udemy', 'Coursera', 'edX', 'YouTube', 'LinkedIn Learning', 'Skillshare', 'Unacademy', 'NPTEL', 'Khan Academy', 'Offline / Classroom'], from: [['sw', 'name', '💻 Software'], ['ven', 'name', '🏪 Vendor'], ['crs', 'plat']], logoFrom: ['ven', 'name', 'logo'], ph: 'Search your software and vendors, or type a platform' }), // 🏫 from Lists › Software and Vendors too
      f('inst', 'Instructor', '👩‍🏫', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a name' }),
      LANG_F(),
      f('url', 'Link', '🔗', 'text', { opt: true, web: true, ph: 'Course page' }),
      f('price', 'Price', '💰', 'number', { m: true, opt: true }),
      // 🛠️ what it teaches, from Study › Skills (kept in step with each skill's 📚 Learned from)
      f('skills', 'Skills', '🛠️', 'links', { opt: true, noCol: true, ph: 'Search your skills, e.g. React', links: [['sk', 'title', '🛠️ Skill', 'photo']], linkNew: 'sk' }),
      f('dur', 'Length (hours)', '⏱️', 'number', { opt: true }),
      f('status', 'Status', '🔖', 'select', { o: ['Want to take', 'In progress', 'Completed'] }),
      f('due', 'Due date', '⏳', 'date', { blank: true }),
      f('start', 'Started on', '▶️', 'date', { blank: true }), f('done', 'Completed on', '🏁', 'date', { blank: true }),
      f('cert', 'Certificate', '📜', 'file', { opt: true }),
      f('notes', 'Notes', '🗒️'),
    ],
    sort: 'title', asc: true,
    // the add / edit form in four boxes: what it is, more about it, when, and the rest
    sections: [
      ['📝 Main', ['title', 'url', 'photo', 'parent']],
      ['ℹ️ More info', ['inst', 'plat', 'lang', 'price', 'skills']],
      ['⏱️ Time', ['dur', 'start', 'done', 'status', 'due']],
      ['🗂️ Other', ['cert', 'notes', '__pics']],
    ],
  },
  video: {
    f: [...SIDE_F(), 
      f('title', 'Video', '▶️'), f('photo', 'Thumbnail', '🖼️', 'file', { img: true, opt: true }),
      f('url', 'Link', '🔗', 'text', { opt: true, web: true, ph: 'YouTube / Instagram / Vimeo link' }),
      // 🎓 a video that's a lesson in one of your courses, or in a module of one (shown ↳)
      f('crs', 'Course / module', '🎓', 'ref', { ref: 'crs', rl: (r) => (r.parent ? `↳ ${r.title}` : r.title), none: '—', opt: true, filter: true, search: true }),
      f('creator', 'Creator / channel', '📺', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a channel', filter: true }),
      f('plat', 'Platform', '📱', 'select', { o: ['YouTube', 'Instagram', 'Vimeo', 'Facebook', 'X', 'TED', 'Other'], none: '—', filter: true }),
      LANG_F({ filter: true }),
      f('dur', 'Length (min)', '⏱️', 'number', { opt: true, filter: true, ranges: [['Under 5 min', 0, 5], ['5–20 min', 5, 20], ['20–60 min', 20, 60], ['1 hour +', 60, Infinity]] }),
      f('status', 'Status', '🔖', 'select', { o: ['To watch', 'In progress', 'Watched'], filter: true, inline: true }),
      f('prio', 'Priority', '🚩', 'select', { o: ['Must', 'Should', 'Could'], none: '—', opt: true, filter: true, inline: true, ranked: true }),
      f('tags', 'Tags', '🏷️', 'tags', { opt: true, filter: true, ph: 'Type a tag and press Enter, e.g. marketing, watch later' }),
      f('due', 'Due date', '⏳', 'date', { blank: true }),
      f('notes', 'Notes', '🗒️'),
    ],
    sort: 'title', asc: true,
    // the add / edit form in three boxes: what it is, more about it, and the rest
    sections: [
      ['📝 Main', ['title', 'photo', 'url']],
      ['ℹ️ More info', ['share', 'biz', 'creator', 'lang', 'plat', 'crs', 'prio', 'dur', 'status', 'due']],
      ['🗂️ Other', ['__pics', 'notes', 'tags']],
    ],
  },
  dcm: { f: [...SIDE_F(), f('title', 'Documentary title', '📽️'), f('photo', 'Poster', '🖼️', 'file', { img: true, opt: true }), f('topic', 'Topic', '🔎', 'text', { opt: true }), f('dir', 'Director', '🎥', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a name' }), LANG_F(), f('status', 'Status', '🔖', 'select', { o: WATCH }), f('notes', 'Notes', '🗒️')], sort: 'title', asc: true },
  // 📺 Learning resources › Web series: series to watch, keep track of, or revisit
  wser: {
    f: [...SIDE_F(), f('title', 'Web series title', '📺'), f('photo', 'Poster', '🖼️', 'file', { img: true, opt: true }),
      f('url', 'Where to watch', '🔗', 'text', { opt: true, web: true, ph: 'Streaming page or link' }),
      f('creator', 'Creator / showrunner', '🎬', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a name' }),
      f('plat', 'Streaming platform', '📱', 'combo', { opt: true, o: ['Netflix', 'Prime Video', 'Disney+ Hotstar', 'JioCinema', 'SonyLIV', 'ZEE5', 'Apple TV+', 'YouTube', 'Other'], from: [['wser', 'plat']], filter: true }),
      f('genre', 'Genre', '🎭', 'select', { o: MOVIE_GENRES, none: 'Select genre', opt: true, filter: true }),
      f('year', 'First released', '📅', 'number', { opt: true, ph: 'e.g. 2024' }),
      f('seasons', 'Seasons', '📚', 'number', { opt: true, ph: 'e.g. 3' }),
      f('episodes', 'Episodes', '🎞️', 'number', { opt: true, ph: 'Total episodes' }),
      LANG_F({ filter: true }), f('status', 'Status', '🔖', 'select', { o: WATCH, filter: true }),
      f('tags', 'Tags', '🏷️', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️'),
    ],
    sort: 'title', asc: true,
    sections: [
      ['📝 Main', ['title', 'photo', 'url']],
      ['ℹ️ More info', ['share', 'biz', 'creator', 'plat', 'genre', 'lang', 'year', 'seasons', 'episodes', 'status']],
      ['🗂️ Other', ['__pics', 'tags', 'notes']],
    ],
  },
  // 🎙️ Learning resources › Podcasts: shows (or single episodes) to listen to, and what you got from them
  pod: { f: [...SIDE_F(), f('title', 'Podcast', '🎙️', 'text', { ph: 'Show or episode, or paste a link' }), f('photo', 'Cover', '🖼️', 'file', { img: true, opt: true }),
    f('host', 'Host', '🎤', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a name' }),
    f('plat', 'Where you listen', '📱', 'combo', { opt: true, o: ['Spotify', 'YouTube', 'Apple Podcasts', 'JioSaavn', 'Google Podcasts', 'Amazon Music', 'Audible'], from: [['pod', 'plat']], filter: true, ph: 'e.g. Spotify' }),
    f('url', 'Link', '🔗', 'url', { opt: true }), f('topic', 'Topic', '🔎', 'text', { opt: true, ph: 'e.g. Business, Health' }), LANG_F(),
    f('status', 'Status', '🔖', 'select', { o: ['To listen', 'Listening', 'Listened'] }), f('notes', 'Notes', '🗒️')], sort: 'title', asc: true },
  // 📰 Learning resources › Blogs: posts and articles to read, and the blogs you follow
  blog: {
    f: [...SIDE_F(), 
      f('title', 'Blog / article', '📰', 'text', { ph: 'Title, or paste the link below' }), f('photo', 'Cover', '🖼️', 'file', { img: true, opt: true }),
      f('url', 'Link', '🔗', 'text', { opt: true, web: true, ph: 'The post or blog page' }),
      f('author', 'Author', '✍️', 'combo', { ...NOT_MET_PICK, ph: 'Search figures or type a name' }),
      f('site', 'Blog / website', '🌐', 'combo', { opt: true, o: ['Medium', 'Substack', 'Dev.to', 'Hashnode', 'WordPress', 'Blogger', 'LinkedIn'], from: [['blog', 'site']], filter: true, ph: 'e.g. Medium, Paul Graham' }),
      f('topic', 'Topic', '🔎', 'text', { opt: true, ph: 'e.g. Startups, Health' }), LANG_F({ filter: true }),
      f('mins', 'Reading time (min)', '⏱️', 'number', { opt: true }),
      f('status', 'Status', '🔖', 'select', { o: ['To read', 'Reading', 'Read'], filter: true, inline: true }),
      f('prio', 'Priority', '🚩', 'select', { o: ['Must', 'Should', 'Could'], none: '—', opt: true, filter: true, inline: true, ranked: true }),
      f('tags', 'Tags', '🏷️', 'tags', { opt: true, filter: true, ph: 'Type a tag and press Enter, e.g. marketing' }),
      f('notes', 'Notes / takeaways', '🗒️'),
    ],
    sort: 'title', asc: true,
    sections: [
      ['📝 Main', ['title', 'photo', 'url']],
      ['ℹ️ More info', ['share', 'biz', 'author', 'site', 'topic', 'lang', 'mins', 'status', 'prio']],
      ['🗂️ Other', ['__pics', 'notes', 'tags']],
    ],
  },
  // Physical logger: height once a year, weight once a week
  ht: { f: [f('date', 'Measured on', '📅', 'date'), f('h', 'Height', '📏', 'number', { ph: 'cm, e.g. 172', fmt: (v) => (+v ? `${+v} cm` : '—') }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'date' },
  wt: { f: [f('date', 'Weighed on', '📅', 'date'), f('w', 'Weight', '⚖️', 'number', { ph: 'kg, e.g. 68.5', fmt: (v) => (+v ? `${+v} kg` : '—') }), f('wa', 'Waist circumference', '📐', 'number', { opt: true, ph: 'cm at the navel, e.g. 82', fmt: (v) => (+v ? `${+v} cm` : '—') }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'date' },
  // 🩺 Physical › ❤️ Health Connect: a day's health readings (filled from Health Connect: Google Fit, watches…, or typed)
  hday: { f: [f('date', 'Date', '📅', 'date'), f('dist', 'Distance', '🛣️', 'number', { opt: true, ph: 'km, e.g. 5.2', fmt: (v) => (v === '' || v == null ? '—' : `${v} km`) }), f('acal', 'Active calories', '🔥', 'number', { opt: true, ph: 'e.g. 420', fmt: (v) => (v === '' || v == null ? '—' : `${v} kcal`) }), f('tcal', 'Total calories burned', '⚡', 'number', { opt: true, ph: 'e.g. 2300', fmt: (v) => (v === '' || v == null ? '—' : `${v} kcal`) }), f('floors', 'Floors climbed', '🪜', 'number', { opt: true, ph: 'e.g. 12', fmt: (v) => (v === '' || v == null ? '—' : `${v}`) }), f('exMin', 'Exercise', '🏃', 'number', { opt: true, ph: 'minutes, e.g. 45', fmt: (v) => (v === '' || v == null ? '—' : `${v} min`) }), f('exN', 'Workouts', '🏋️', 'number', { opt: true, ph: 'e.g. 1', fmt: (v) => (v === '' || v == null ? '—' : `${v}`) }), f('hrAvg', 'Heart rate (average)', '❤️', 'number', { opt: true, ph: 'e.g. 78', fmt: (v) => (v === '' || v == null ? '—' : `${v} bpm`) }), f('hrMin', 'Heart rate (lowest)', '💙', 'number', { opt: true, ph: 'e.g. 55', fmt: (v) => (v === '' || v == null ? '—' : `${v} bpm`) }), f('hrMax', 'Heart rate (highest)', '💗', 'number', { opt: true, ph: 'e.g. 150', fmt: (v) => (v === '' || v == null ? '—' : `${v} bpm`) }), f('hrRest', 'Resting heart rate', '🫀', 'number', { opt: true, ph: 'e.g. 62', fmt: (v) => (v === '' || v == null ? '—' : `${v} bpm`) }), f('spo2', 'Blood oxygen (SpO2)', '🩸', 'number', { opt: true, ph: 'e.g. 97', fmt: (v) => (v === '' || v == null ? '—' : `${v}%`) }), f('bp', 'Blood pressure', '🩺', 'text', { opt: true, ph: 'e.g. 120/80' }), f('fat', 'Body fat', '🧈', 'number', { opt: true, ph: 'e.g. 18.5', fmt: (v) => (v === '' || v == null ? '—' : `${v}%`) }), f('resp', 'Breathing rate', '🌬️', 'number', { opt: true, ph: 'e.g. 15', fmt: (v) => (v === '' || v == null ? '—' : `${v}/min`) }), f('water', 'Water', '💧', 'number', { opt: true, ph: 'e.g. 2000', fmt: (v) => (v === '' || v == null ? '—' : `${v} ml`) }), f('vo2', 'VO2 max', '🫁', 'number', { opt: true, ph: 'e.g. 42', fmt: (v) => (v === '' || v == null ? '—' : `${v} ml/kg/min`) }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'date',
    sections: [['🏃 Activity', ['date', 'dist', 'acal', 'tcal', 'floors', 'exMin', 'exN']], ['❤️ Heart & body', ['hrAvg', 'hrMin', 'hrMax', 'hrRest', 'spo2', 'bp', 'fat', 'resp', 'vo2']], ['🗂️ Other', ['water', 'notes']]] },
  stp: { f: [f('date', 'Date', '📅', 'date'), f('steps', 'Steps', '👟', 'number', { ph: 'e.g. 8500', fmt: (v) => (+v ? (+v).toLocaleString('en-IN') : '—') }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'date' },
  // 🏘️ Lists › Places › Sector / Locality, and 🏢 the buildings in each (a building is in one sector)
  sect: { f: [f('name', 'Sector / locality', '🏘️', 'text', { ph: 'e.g. Sector 62, Koramangala' }), ECON_F(), IS_IT_F(),
    // 📍 searched with Google (or a pasted Google Maps link): city, state, country and PIN are filled from it after saving
    f('loc', 'Address', '📍', 'text', { opt: true, maps: true, ph: 'Search it with Google, or paste a Google Maps link' }),
    // ↳ a locality inside a bigger one (e.g. S Block inside DLF Phase 3): it's listed indented under it
    f('parent', 'Sub-locality of', '↳', 'ref', { ref: 'sect', rl: sectLabel, none: '— (not part of another)', opt: true, search: true, noCol: true, noShow: true }),
    // ↳ the other way round: the sub-localities inside it (Places › Sub-localities). Not kept on the row: picking one sets its
    // Sub-locality of to this one (and unpicking clears it), and the form shows the ones that are in it now
    f('kids', 'Inner sub-localities', '↳', 'ref', { ref: 'sect', many: true, search: true, rl: sectLabel, opt: true, noCol: true, noShow: true }),
    ...REGION_F(),
    // 🧭 the sectors / localities next to it (picked, or kept from the nearest ones Google Maps finds)
    f('borders', 'Borders with', '🧭', 'ref', { ref: 'sect', many: true, search: true, rl: sectLabel, opt: true, filter: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true, ph: 'Type a tag and press Enter, e.g. posh, market' }),
    f('notes', 'Notes', '🗒️'),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true })], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    // the add / edit form in three boxes: what it is, where it is, and the rest
    sections: [['📝 Main', ['name', 'eclass', 'isit', 'loc', 'parent', 'kids']], ['📍 Location info', ['city', 'pin', 'state', 'country', 'borders']], ['🗂️ Other', ['tags', 'notes', 'photo', '__pics']]] },
  // 🔖 Lists › Custom tags: your own tags, suggested in every Tags box across the app
  ctag: { f: [f('name', 'Tag', '🔖', 'text', { ph: 'e.g. urgent, family, side project' }), f('icon', 'Icon', '😀', 'text', { opt: true, ph: 'An emoji, e.g. ⭐' }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'name', asc: true, unique: 'name' },
  // 🏨 Lists › Places › Hotels
  hotel: { f: [f('name', 'Hotel', '🏨', 'text', { ph: 'e.g. The Oberoi, Gurugram' }), ECON_F(), DEV_F(), PSTAT_F(), IS_IT_F(),
    f('stars', 'Star rating', '⭐', 'select', { o: ['1 star', '2 star', '3 star', '4 star', '5 star', 'Unrated'], none: '—', opt: true, filter: true }),
    f('price', 'Price a night', '💰', 'number', { m: true, opt: true }), f('phone', 'Phone', '📞', 'text', { opt: true }), f('phoneWho', 'Contact name (for reference)', '👤', 'text', { opt: true, ph: 'Whose number, e.g. Ramesh, front desk' }), f('web', 'Website', '🔗', 'url', { opt: true }),
    ...WHERE_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'dev', 'pstat', 'isit', 'stars', 'price', 'phone', 'phoneWho', 'web', ...WHERE]], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  // 🎉 Lists › Places › Banquet halls / resorts: for weddings, parties and events (or a getaway)
  banq: { f: [f('name', 'Banquet hall / resort', '🎉', 'text', { ph: 'e.g. Kingdom of Dreams, Heritage Village Resort' }), ECON_F(), IS_IT_F(),
    f('kind', 'Type', '🏛️', 'select', { o: ['Banquet hall', 'Resort', 'Banquet hall & resort', 'Farmhouse / lawn'], none: '—', opt: true, filter: true }),
    f('cap', 'Guests it holds', '👥', 'number', { opt: true, ph: 'e.g. 500' }), f('price', 'Price', '💰', 'number', { m: true, opt: true }),
    f('priceFor', 'Price for', '🧾', 'select', { o: ['A plate', 'A day', 'A night', 'An event'], none: '—', opt: true }),
    f('phone', 'Phone', '📞', 'text', { opt: true }), f('phoneWho', 'Contact name (for reference)', '👤', 'text', { opt: true, ph: 'Whose number, e.g. Ramesh, manager' }), f('web', 'Website', '🔗', 'url', { opt: true }),
    ...WHERE_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'isit', 'kind', 'cap', 'price', 'priceFor', 'phone', 'phoneWho', 'web', ...WHERE]], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  // 🛏️ Lists › Places › Co-living spaces / PG
  pg: { f: [f('name', 'Co-living space / PG', '🛏️', 'text', { ph: 'e.g. Stanza Living, Zolo, Sharma PG' }), ECON_F(), IS_IT_F(),
    f('kind', 'Type', '🏠', 'select', { o: ['Co-living space', 'PG (paying guest)', 'Hostel'], none: '—', opt: true, filter: true }),
    f('for', 'For', '👥', 'select', { o: ['Boys', 'Girls', 'Co-ed', 'Working professionals', 'Students'], none: '—', opt: true, filter: true }),
    f('sharing', 'Room sharing', '🛌', 'multi', { o: ['Single', 'Double', 'Triple', 'Dormitory'], opt: true, filter: true }),
    f('rent', 'Rent a month', '💰', 'number', { m: true, opt: true }), f('meals', 'Meals included?', '🍱', 'checkbox', { filter: true }),
    f('phone', 'Phone', '📞', 'text', { opt: true }), f('phoneWho', 'Contact name (for reference)', '👤', 'text', { opt: true, ph: 'Whose number, e.g. Ramesh, front desk' }), ...WHERE_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'isit', 'kind', 'for', 'sharing', 'rent', 'meals', 'phone', 'phoneWho', ...WHERE]], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  // 🏫 Lists › Places › Schools
  school: { f: [f('name', 'School', '🏫', 'text', { ph: 'e.g. Delhi Public School, Sector 45' }), ECON_F(), IS_IT_F(),
    f('stype', 'Type', '🏛️', 'select', { o: ['Private', 'Government', 'International', 'Play school'], none: '—', opt: true, filter: true }),
    f('board', 'Board', '📚', 'select', { o: ['CBSE', 'ICSE / ISC', 'State board', 'IB', 'Cambridge (IGCSE)', 'Other'], none: '—', opt: true, filter: true }),
    f('classes', 'Classes', '🎒', 'select', { o: ['Pre-school', 'Up to 5th', 'Up to 8th', 'Up to 10th', 'Up to 12th'], none: '—', opt: true, filter: true }),
    f('fee', 'Fees a year', '💰', 'number', { m: true, opt: true }), f('phone', 'Phone', '📞', 'text', { opt: true }), f('phoneWho', 'Contact name (for reference)', '👤', 'text', { opt: true, ph: 'Whose number, e.g. Ramesh, front desk' }), f('web', 'Website', '🔗', 'url', { opt: true }),
    ...WHERE_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'isit', 'stype', 'board', 'classes', 'fee', 'phone', 'phoneWho', 'web', ...WHERE]], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  // 🚇 Lists › Places › Metro stations
  // 💻 Lists › Places › Co-working spaces: where you can work from (desks, cabins, meeting rooms), what it costs and offers
  cowork: { f: [f('name', 'Co-working space', '💻', 'text', { ph: 'e.g. WeWork Cyber Hub, 91springboard' }), ECON_F(), IS_IT_F(),
    // 🏷️ the brand / operator is an organization (Lists › Organization): picked, or ＋ created right there
    f('brand', 'Brand / operator', '🏷️', 'ref', { ref: 'ven', rl: (r) => r.name, rimg: 'logo', none: '—', opt: true, filter: true, search: true, addNew: 'organization', addNewWith: { share: 'Work' } }),
    // 🟢 coming soon (not open yet), open or not, and when open: seats free or the centre full (picked as "Operational › Center filled"; Operational alone works too)
    f('opStat', 'Operational status', '🟢', 'select', { o: ['Coming soon', { g: 'Operational', self: true, o: ['Seats available', 'Center filled'] }, 'Temporarily closed', 'Permanently closed'], none: '—', opt: true, filter: true }),
    // (no longer asked: seating options, amenities and your rating; what was saved stays)
    f('seats', 'Seating options', '🪑', 'multi', { o: ['Day pass', 'Hot desk', 'Dedicated desk', 'Private cabin', 'Meeting room', 'Event space', 'Virtual office'], opt: true, hide: true, noCol: true, noShow: true }),
    f('dayRate', 'Day pass price', '🎟️', 'number', { m: true, opt: true }),
    // 💰 prices per seat, a month, before taxes (GST)
    f('monthRate', 'Open dedicated seat: per seat price (excl. taxes)', '🪑', 'number', { m: true, opt: true }),
    f('cabinRate', 'Private cabin seat: per seat price (excl. taxes)', '🚪', 'number', { m: true, opt: true }),
    f('hours', 'Open', '🕘', 'select', { o: ['24 × 7', 'Weekdays only', 'Mon–Sat', 'Every day (daytime)'], none: '—', opt: true, filter: true }),
    f('amen', 'Amenities', '✨', 'multi', { o: ['High-speed Wi-Fi', 'Power backup', 'Coffee / tea', 'Cafeteria', 'Meeting rooms', 'Phone booths', 'Printing', 'Parking', 'Lockers', 'Gym', 'Pet friendly', 'Metro nearby'], opt: true, hide: true, noCol: true, noShow: true }),
    f('rating', 'Your rating', '⭐', 'select', { o: ['5 ★', '4 ★', '3 ★', '2 ★', '1 ★'], ranked: true, none: '—', opt: true, hide: true, noCol: true, noShow: true }),
    // (in the views: website, then email)
    f('phone', 'Contact number', '📞', 'text', { opt: true }), f('phoneWho', 'Contact name (for reference)', '👤', 'text', { opt: true, ph: 'Whose number, e.g. Ramesh, front desk' }), f('web', 'Website', '🔗', 'url', { opt: true }), f('email', 'Email', '✉️', 'email', { opt: true }),
    // the address is searched with Google Maps (city, state and PIN are filled from it)
    ...WHERE_F().map((x) => (x.n === 'addr' ? { ...x, l: 'Google Maps location' } : x.n === 'sect' ? { ...x, l: 'Locality' } : x)),
    // 👥 the people there, linked with Relationships › contacts (a new one can be added right here)
    ...([['founder', 'Founder', '🚀'], ['salesMgr', 'Sales manager', '💼'], ['commMgr', 'Community manager', '🤝'], ['facMgr', 'Facility manager', '🛠️']] as const).map(([n, l, ic]) =>
      f(n, l, ic, 'ref', { ref: 'con', rl: (r) => r.name, rimg: 'photo', none: '—', opt: true, search: true, addNew: 'contact', noCol: true })),
    ...WORK_HOURS_F(),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [
      ['📝 Main', ['name', 'isit', 'brand', 'opStat', 'email', 'phone', 'phoneWho']],
      ['📍 Location', ['addr', 'sect', 'city', 'state', 'pin', 'road', 'country']],
      ['👥 Contact info', ['founder', 'salesMgr', 'commMgr', 'facMgr']],
      ['💰 Pricing', ['monthRate', 'cabinRate', 'dayRate']],
      ['🕘 Working days & timings', ['hours', ...WORK_HOURS]],
      ['🗂️ Others', ['tags', 'photo', '__pics', 'eclass', 'web', 'notes']],
    ] },
  // 🚦 Lists › Places › Chowks: traffic intersections (crossings, roundabouts), with the roads that meet there
  chowk: { f: [f('name', 'Chowk / intersection', '🚦', 'text', { ph: 'e.g. IFFCO Chowk, Rajiv Chowk' }), ECON_F(), IS_IT_F(),
    f('ctype', 'Type', '🔀', 'select', { o: ['Four-way crossing', 'T-junction', 'Y-junction', 'Roundabout / rotary', 'Multi-way junction', 'Flyover above', 'Underpass below', 'Other'], none: '—', opt: true, filter: true }),
    f('signal', 'Traffic signal?', '🚦', 'checkbox', { filter: true }),
    f('roads', 'Roads that meet here', '🛣️', 'ref', { ref: 'road', many: true, search: true, rl: (r) => [r.name, r.city].filter(Boolean).join(', '), rimg: 'photo', opt: true, filter: true }),
    f('traffic', 'Usual traffic', '🚗', 'select', { o: ['Light', 'Moderate', 'Heavy', 'Jam-prone'], none: '—', opt: true, filter: true }),
    ...WHERE_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'isit', 'ctype', 'signal', 'roads', 'traffic', ...WHERE]], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  metro: { f: [f('name', 'Metro station', '🚇', 'text', { ph: 'e.g. MG Road, Cyber City' }), ECON_F(), IS_IT_F(),
    f('lines', 'Line(s)', '🛤️', 'chips', { opt: true, filter: true, from: [['metro', 'lines']], ph: 'e.g. Yellow Line, Rapid Metro' }),
    f('mtype', 'Type', '🚉', 'select', { o: ['Metro', 'Rapid Metro', 'Light rail', 'RRTS', 'Monorail', 'Other'], none: '—', opt: true, filter: true }),
    f('xchg', 'Interchange?', '🔀', 'checkbox', { filter: true }), f('parking', 'Parking?', '🅿️', 'checkbox', { filter: true }),
    ...WHERE_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'isit', 'lines', 'mtype', 'xchg', 'parking', ...WHERE]], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  // 🛏️ Lists › Places › Rooms: the rooms of your places (home office, bedroom, kitchen…), each in one of your Places
  room: { f: [f('name', 'Room', '🛏️', 'text', { ph: 'e.g. Home office, Master bedroom, Kitchen' }), IS_IT_F(),
    // the type isn't asked (the name says it); older rooms keep theirs
    f('rtype', 'Type', '🚪', 'select', { hide: true, o: ['Bedroom', 'Kitchen', 'Living room', 'Home office', 'Bathroom', 'Balcony', 'Dining room', 'Store room', 'Pooja room', 'Guest room', 'Kids’ room', 'Garage', 'Other'], none: '—', opt: true, filter: true }),
    f('plc', 'In place', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '— Pick the place it’s in', opt: true, filter: true, search: true, addNew: 'place' }),
    f('floor', 'Floor', '🏢', 'text', { opt: true, ph: 'e.g. Ground, 1st' }), f('size', 'Size', '📐', 'text', { opt: true, ph: 'e.g. 12 × 14 ft, 160 sq ft' }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'plc',
    sections: [['📝 Main', ['name', 'isit', 'plc', 'floor', 'size']], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  // 🛍️ Lists › Places › Malls
  mall: { f: [f('name', 'Mall', '🛍️', 'text', { ph: 'e.g. Ambience Mall, DLF CyberHub' }), ECON_F(), DEV_F(), IS_IT_F(),
    f('hours', 'Opening hours', '🕙', 'text', { opt: true, ph: 'e.g. 10 am – 10 pm' }),
    // 🏪 the shops and brands inside, from Lists › Organization
    f('shops', 'Shops / brands inside', '🏪', 'ref', { ref: 'ven', many: true, search: true, rl: (r) => r.name, rimg: 'logo', opt: true, filter: true }),
    f('parking', 'Parking?', '🅿️', 'checkbox', { filter: true }), f('phone', 'Phone', '📞', 'text', { opt: true }), f('phoneWho', 'Contact name (for reference)', '👤', 'text', { opt: true, ph: 'Whose number, e.g. Ramesh, front desk' }), f('web', 'Website', '🔗', 'url', { opt: true }),
    ...WHERE_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'dev', 'isit', 'hours', 'shops', 'parking', 'phone', 'phoneWho', 'web', ...WHERE]], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]] },
  // 🛣️ Lists › Places › Roads: a road, its city, and the sectors / localities it runs through
  road: { f: [f('name', 'Road', '🛣️', 'text', { ph: 'e.g. Golf Course Road, MG Road' }), ECON_F(), IS_IT_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    ...REGION_F(),
    f('start', 'Start location', '🚩', 'text', { opt: true, maps: true, ph: 'Where it starts: search a place or paste a Google Maps link' }),
    f('end', 'End location', '🏁', 'text', { opt: true, maps: true, ph: 'Where it ends: search a place or paste a Google Maps link' }),
    f('sects', 'Sectors / localities it passes through', '🏘️', 'ref', { ref: 'sect', many: true, search: true, rl: sectLabel, rimg: 'photo', opt: true, filter: true }),
    f('loc', 'Google Maps location', '📌', 'text', { opt: true, maps: true, ph: 'Search it or paste a Google Maps link' }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true, ph: 'Type a tag and press Enter, e.g. highway, traffic' }),
    f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    // the add / edit form in two boxes: the road, and the rest (photos — the cover and more — location, notes)
    sections: [['📝 Main', ['name', 'eclass', 'isit', 'start', 'end', 'city', 'state', 'country', 'pin', 'sects']], ['🗂️ Other', ['photo', '__pics', 'loc', 'tags', 'notes']]] },
  // 🏡 Lists › Places › Residentials: a housing society, township or homes, its type and who it's for, the sector / locality and road it's on
  soc: { f: [f('name', 'Name', '🏡', 'text', { ph: 'e.g. DLF Belvedere Park, Palam Vihar' }), ECON_F(), DEV_F(), PSTAT_F(), IS_IT_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('rtype', 'Type', '🏘️', 'select', { opts: () => RES_TYPES, none: '— Pick its type', opt: true, filter: true }),
    f('rchar', 'Characteristic', '👥', 'multi', { o: ['Standard', 'Senior living', 'Student living', 'Children living', 'Bachelors'], opt: true, filter: true }),
    f('sect', 'In sector / locality', '🏘️', 'ref', { ref: 'sect', rl: sectLabel, rimg: 'photo', none: '— Pick its sector', opt: true, filter: true, search: true, addNew: 'sector' }),
    f('road', 'On road', '🛣️', 'ref', { ref: 'road', rl: (r) => [r.name, r.city].filter(Boolean).join(', '), rimg: 'photo', none: '—', opt: true, filter: true, search: true, addNew: 'road' }),
    f('towers', 'Towers / blocks', '🏢', 'number', { opt: true, ph: 'e.g. 12' }), f('flats', 'Flats / homes', '🚪', 'number', { opt: true, ph: 'e.g. 600' }),
    f('loc', 'Location', '📌', 'text', { opt: true, maps: true, ph: 'Search it or paste a Google Maps link' }), ...REGION_F(), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city' },
  bldg: { f: [f('name', 'Office building', '🏢', 'text', { ph: 'e.g. Tower B, Galaxy Business Park' }), ECON_F(), DEV_F(), PSTAT_F(), IS_IT_F(),
    f('addr', 'Address', '📍', 'text', { opt: true, maps: true, ph: 'Search an address or paste a Google Maps link' }),
    ...REGION_F(),
    // 🏘️ one or more (a building on the edge of two sectors): searched and picked as chips; at least one
    f('sect', 'In sector / locality', '🏘️', 'ref', { ref: 'sect', many: true, search: true, rl: sectLabel, rimg: 'photo', filter: true }),
    f('road', 'On road', '🛣️', 'ref', { ref: 'road', rl: (r) => [r.name, r.city].filter(Boolean).join(', '), rimg: 'photo', none: '—', opt: true, filter: true, search: true, addNew: 'road' }),
    // 🏢 the companies / organizations in it (Lists › Organization); kept in step with each one's own Office building
    f('orgs', 'Companies / organizations sitting here', '🏛️', 'ref', { ref: 'ven', many: true, search: true, rl: (r) => r.name, rimg: 'logo', opt: true, filter: true }),
    ...WORK_HOURS_F(),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'city',
    sections: [['📝 Main', ['name', 'eclass', 'dev', 'pstat', 'isit', 'photo', 'addr', 'city', 'state', 'country', 'pin', 'sect', 'road', 'orgs']], ['🕘 Working days & timings', WORK_HOURS], ['🗂️ Other', ['__pics', 'notes']]] },
  plc: { f: [f('title', 'Place', '📍'), { ...ECON_F(), hideWhen: ['ptype', ['Sports area']] as [string, string[]] }, IS_IT_F(), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('loc', 'Location', '📌', 'text', { opt: true, maps: true, ph: 'Search a place or paste a Google Maps link' }), REGION('city'), REGION('state'), REGION('country'), PIN_F(), f('carpet', 'Carpet size', '📏', 'text', { opt: true, ph: 'e.g. 850 sq ft', noCol: false, hideWhen: ['ptype', ['Sports area']] as [string, string[]] }), f('super', 'Super size', '📐', 'text', { opt: true, ph: 'e.g. 1,100 sq ft', hideWhen: ['ptype', ['Sports area']] as [string, string[]] }), f('ptype', 'Place type', '🧭', 'select', { o: ['City', 'House', 'Co-study place', 'Beach', 'Mountain', 'Nature', 'Landmark', 'Restaurant / Cafe', 'Amusement / Water Park', 'Educational institute', 'Banquet hall / Resort', 'Sports area', 'Other'] }), f('status', 'Visit status', '🧭', 'select', { o: VISIT_STATUS, filter: true }), f('first', 'First time visited', '🛬', 'date', { blank: true }), f('lastv', 'Last time visited', '🔁', 'date', { blank: true }), f('freq', 'Visit frequently?', '⭐', 'checkbox', { filter: true }),
    // 📦 the budget items kept here (e.g. Home office: Study table, Chair), like a bag's contents; each item's 📍 Related to place follows it
    f('items', 'What’s here', '📦', 'links', { opt: true, ph: 'Search your budget items, e.g. Study table, Chair', links: [['bud', 'name', '🎯 Budget item', 'photo']], hideWhen: ['ptype', ['Sports area']] as [string, string[]] }),
    f('notes', 'Notes', '🗒️')], sort: 'title', asc: true, unique: 'title', uniqueIn: 'city' },
  // 📒 Places › Place logger: each time you go somewhere (like the Food logger, a meal at a time). The place is picked from
  // any Places tab, or typed: a new name joins 📍 Places as Visited, and a 📍 Places row's first / last visit follow the log.
  plog: { f: [f('date', 'Date', '📅', 'date', { yesterday: true }), f('time', 'Time', '🕒', 'time', { now: true, unsure: 'Not sure', unsureFirst: true }),
    f('place', 'Place', '📍', 'combo', { from: PLOG_FROM, ph: 'Search your places or type a new one' }),
    f('why', 'Why you went', '🎯', 'combo', { opt: true, filter: true, o: PLOG_WHY, from: [['plog', 'why']], ph: 'e.g. Meeting, Shopping, Eating out' }),
    f('with', 'With', '👥', 'chips', { opt: true, from: [['con', 'name', '', contactPhoneLabel]], logoFrom: ['con', 'name', 'photo'], ph: 'Search contacts you were with' }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'date', name: 'place' },
  activityAchievementLog: {
    f: [
      f('title', 'Title', '📝', 'text', { ph: 'What did you do or achieve?' }),
      f('date', 'Date', '📅', 'date', { yesterday: true }),
      f('type', 'Type', '🏷️', 'select', { o: ['Activity', 'Failure', 'Achievement'], filter: true }),
      f('goalId', 'Completed goal', '🏔️', 'text', { hide: true, noCol: true, noShow: true }),
      ...SIDE_F(),
      f('cat', 'Life area', '🧭', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', opt: true, filter: true, hideWhen: ['share', ['Work']] }),
      f('notes', 'Notes', '🗒️', 'text', { opt: true }),
    ],
    name: 'title',
    sort: 'date',
  },
  peopleLog: { f: [
    f('date', 'Date', '📅', 'date', { yesterday: true }),
    f('time', 'Time', '🕒', 'time', { now: true, opt: true, clearTime: true }),
    f('person', 'Person', '👤', 'combo', { from: [['con', 'name', '👥 My Contacts', peopleLoggerContactDetails]], ph: 'Choose a contact or type a name' }),
    f('notes', 'Notes', '🗒️', 'text', { opt: true }),
  ], sort: 'date', name: 'person' },
  shop: { f: [f('item', 'Item', '🛍️'), f('qty', 'Qty', '🔢', 'number', { opt: true }), f('price', 'Price', '💲', 'number', { m: true, opt: true }), f('cat', 'Category', '🏷️', 'select', FIN_CAT_SEL), f('store', 'Store', '🏬', 'text', { opt: true })], done: true, sort: 'item', asc: true },
  sw: { f: [
      // personal, a business's (its own tab), or both
      f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
      { ...BIZ_F, l: 'Which business', many: true, showWhen: ['share', ['Work', 'Both']] },
      f('name', 'Software name', '💻', 'combo', { from: OWN_WORK, ph: 'Type a name, or pick a business or job of yours' }), f('photo', 'Logo', '🖼️', 'file', { img: true, opt: true }), f('vendor', 'Vendor (brand)', '🏪', 'combo', { opt: true, ph: 'Search vendors or type a brand, e.g. Adobe', from: [['ven', 'name', '🏪 Vendor'], ...OWN_WORK, ['sw', 'vendor']], logoFrom: ['ven', 'name', 'logo'] }),
      // a software that's also a vendor (e.g. Canva): it shows in Lists › Vendors too; the other way round from a vendor's Is it a software also?
      f('isVen', 'Is it a vendor also?', '🏪', 'checkbox', { notIfOther: ['vendor', 'name'] }),
      f('plat', 'Platform type', '📱', 'multi', { o: PLATS, opt: true }),
      // each link only when its platform is ticked
      f('iurl', 'iOS app link', '🍎', 'text', { opt: true, web: true, ph: 'Apple App Store link', showWhen: ['plat', ['Mobile application']], profileWhen: (p) => !p?.mobileOS || p.mobileOS === 'ios' || p.mobileOS === 'both' }),
      f('aurl', 'Android app link', '🤖', 'text', { opt: true, web: true, ph: 'Google Play Store link', showWhen: ['plat', ['Mobile application']], profileWhen: (p) => !p?.mobileOS || p.mobileOS === 'android' || p.mobileOS === 'both' }),
      f('wurl', 'Website link', '🌐', 'text', { opt: true, web: true, ph: 'e.g. figma.com', showWhen: ['plat', ['Web application']] }),
      // where you sign in and use it, which often isn't the home page (e.g. figma.com/files)
      f('acurl', 'Access link', '🔑', 'text', { opt: true, web: true, ph: 'Where you sign in / use it, e.g. figma.com/files', showWhen: ['plat', ['Web application']] }),
      f('emailAccount', 'Email account', '📧', 'ref', { ref: 'pw', opt: true, search: true, none: 'No email account selected', linkIf: isEmailAccount,
        rl: (r) => [r.email || r.user, r.site].filter(Boolean).join(' · ') || 'Email account' }),
      f('xurl', 'Extension link', '🧩', 'text', { opt: true, web: true, ph: 'Chrome Web Store link', showWhen: ['plat', ['Browser extension']] }),
      // one tick per platform you download it on (a row's `stock` stays "downloaded on any", shared with its budgets)
      f('dlm', 'Downloaded on mobile?', '📱', 'checkbox', { yn: ['Downloaded on mobile', 'Not on mobile'], tick: true, showWhen: ['plat', ['Mobile application']], onlyIf: (r) => [].concat(r.plat || []).includes('Mobile application' as never) }),
      f('dld', 'Downloaded on desktop?', '🖥️', 'checkbox', { yn: ['Downloaded on desktop', 'Not on desktop'], tick: true, showWhen: ['plat', ['Desktop application']], onlyIf: (r) => [].concat(r.plat || []).includes('Desktop application' as never) }),
      f('durl', 'Desktop app link', '💻', 'text', { opt: true, web: true, ph: 'Download page link', showWhen: ['plat', ['Desktop application']] }), f('tags', 'Tags', '🔖', 'tags', { opt: true, ph: 'e.g. design, AI, productivity', filter: true }), f('arch', 'Archived', '🗄️', 'checkbox', { opt: true, noCol: true, noShow: true, mini: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true },
  pw: { f: [
      // personal, work (which business), or both: its tab on the Logins page
      f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
      { ...BIZ_F, l: 'Which business', many: true, showWhen: ['share', ['Work', 'Both']] },
      f('site', 'Website / App', '🌐', 'combo', { ph: 'Search your software list or type a site', from: [['sw', 'name'], ['pw', 'site']], logoFrom: ['sw', 'name', 'photo'] }), f('sw', 'Software', '💻', 'ref', { ref: 'sw', rl: (r) => r.name, rimg: 'photo', none: 'Not in the software list', filter: true }), f('brand', 'Vendor (brand)', '🏪', 'ref', { ref: 'ven', rl: (r) => r.name, rimg: 'logo', none: '—', opt: true, filter: true,
    // also a business (Work › Business) as "biz:<id>" or a job as "wk:<id>"
    refExtra: (l) => [...l('biz').map((b: any) => [`biz:${b.id}`, `🏢 ${b.name}`] as [string, string]), ...l('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string])] }), f('type', 'Type', '🗂️', 'select', { o: ['Email', 'Other'], default: 'Other', filter: true }), f('user', 'Username', '👤', 'combo', { opt: true, from: [['pw', 'user']], filter: true, ph: 'If it has one' }), f('email', 'Email', '📧', 'combo', { opt: true, copy: true, from: [['pw', 'email']], filter: true, ph: 'name@example.com' }), f('pw', 'Password', '🔑', 'password', { mask: 2, opt: true }), f('url', 'Link', '🔗', 'url', { opt: true }), f('pcat', 'Category', '🏷️', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'site', asc: true },
  // quotes you like: who said it, where it's from and what it's about (the same categories as tasks and habits)
  qt: { f: [f('quote', 'Quote', '💬', 'text', { wide: true, ph: 'The quote, as said or written' }), f('author', 'Said by', '🗣️', 'combo', { ...NOT_MET_PICK, from: [['nm', 'name'], ['qt', 'author']], ph: 'Search figures, or type a new name to create one', filter: true, create: 'figure' }), f('src', 'Source', '📚', 'text', { opt: true, ph: 'A book, film, speech…' }), f('cat', 'Category', '🧩', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', filter: true }), f('fav', 'Favourite?', '⭐', 'checkbox'), f('notes', 'Notes', '🗒️')] },
  // bags you store things in: what each one is, where it's kept and what's packed in it (items from your Budget list)
  // schools, colleges and universities you went to or go to, and the people you know from each (linked both ways with Contacts)
  edu: { f: [
      f('name', 'Institute', '🏫'), f('photo', 'Logo / photo', '🖼️', 'file', { img: true, opt: true }),
      f('kind', 'Type', '🧩', 'select', { o: ['School', 'College', 'University', 'Coaching', 'Other'], filter: true }),
      f('status', 'Status', '📌', 'select', { o: ['Current', 'Past'], filter: true }),
      f('course', 'Class / course', '🎓', 'chips', { opt: true, filter: true, keepSuggestionsOpen: true, o: ['Nursery', 'LKG', 'UKG', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th', '12th Science', '12th Commerce', '12th Arts', 'Diploma', 'B.Com', 'B.Sc', 'B.A', 'B.Tech', 'B.E', 'BBA', 'BCA', 'B.Pharm', 'MBBS', 'B.Arch', 'LLB', 'M.Com', 'M.Sc', 'M.A', 'M.Tech', 'MBA', 'MCA', 'PhD'], from: [['edu', 'course']], ph: 'Pick one or more, or type a course, e.g. 12th Science, B.Com' }),
      f('from', 'From (year)', '📅', 'number', { opt: true, ph: 'e.g. 2018' }),
      f('to', 'To (year)', '📅', 'number', { opt: true, ph: 'Blank if you’re still there', showWhen: ['status', ['Past']] }),
      f('addr', 'Place', '📍', 'text', { opt: true, maps: true, ph: 'Search the institute or its address' }), f('web', 'Website', '🔗', 'url', { opt: true }),
      f('people', 'People from here', '👥', 'links', { opt: true, links: [['con', 'name', '👤 Contact', 'photo']], linkNew: 'con', ph: 'Search contacts, or type a new name' }),
      f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️'),
    ], sort: 'name', asc: true },
  bag: { f: [f('name', 'Bag', '👜'), f('icon', 'Emoji', '😀', 'text', { opt: true, noCol: true, noShow: true, ph: 'An emoji, e.g. 🎒 🧳 👝' }), f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('btype', 'Type', '🧳', 'select', { o: ['Backpack', 'Suitcase', 'Duffel', 'Handbag', 'Tote', 'Laptop bag', 'Pouch', 'Storage box', 'Other'], filter: true }), f('color', 'Colour', '🎨', 'text', { opt: true }), f('kept', 'Kept at', '📍', 'combo', { opt: true, from: [['bag', 'kept']], ph: 'e.g. Bedroom cupboard, under the bed', filter: true }), f('inside', "What's inside", '📦', 'links', { opt: true, noCol: true, ph: 'Search your budget items', links: [['bud', 'name', '🎯 Budget item', 'photo']] }), f('bud', 'Budget item', '🎯', 'ref', { ref: 'bud', rl: (r) => r.name, rimg: 'photo', none: '— Not in your budget', opt: true, noCol: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true },
  // personal, or which job or business; then its area: a life area, a business area, or both
  // 💎 Lists › Values: what you (or a business / job) stand for, each with what it means and how it shows day to day
  val: { f: [f('name', 'Value', '', 'text', { ph: 'e.g. Honesty, Customer first, Ownership' }),
    f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
    { ...BIZ_F, l: 'Which business or job ?', many: true, none: '— Select…', showWhen: ['share', ['Work', 'Both']], refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
    f('icon', 'Icon', '😀', 'text', { opt: true, noCol: true, ph: 'An emoji, e.g. 🤝' }),
    f('meaning', 'What it means', '💭', 'text', { para: true, opt: true, ph: 'In one or two lines' }),
    f('does', 'How it shows (we do)', '✅', 'text', { para: true, opt: true, ph: 'Behaviours, e.g. we say no early and clearly' }),
    f('donts', 'What it isn’t (we don’t)', '🚫', 'text', { para: true, opt: true, ph: 'e.g. we don’t hide bad news' }),
    f('why', 'Why it matters', '🎯', 'text', { para: true, opt: true }),
    f('story', 'An example / story', '📖', 'text', { para: true, opt: true, noCol: true }),
    f('rank', 'Rank', '🏆', 'number', { opt: true, ph: '1 = most important' }),
    f('opposite', 'Opposite (un-value)', '↔️', 'ref', { ref: 'uval', rl: (r) => r.name, rimg: 'photo', none: '—', opt: true, search: true, filter: true }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'rank', asc: true, unique: 'name', uniqueIn: 'biz',
    sections: [['📝 Main', ['name', 'photo', 'share', 'biz', 'meaning', 'opposite']], ['🗂️ Others', ['icon', 'does', 'donts', 'why', 'story', 'rank', 'tags', 'notes']]] },

  // 🚫 Lists › Un-values: the opposite of your values - behaviours/traits to avoid (personal, business, or job)
  uval: { f: [f('name', 'Un-value', '', 'text', { ph: 'e.g. Dishonesty, Blame, Shortcuts' }),
    f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
    { ...BIZ_F, l: 'Which business or job ?', many: true, none: '— Select…', showWhen: ['share', ['Work', 'Both']], refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
    f('icon', 'Icon', '😀', 'text', { opt: true, noCol: true, ph: 'An emoji, e.g. 🚫' }),
    f('meaning', 'What it means', '💭', 'text', { para: true, opt: true, ph: 'In one or two lines' }),
    f('does', 'How it shows (we do NOT want)', '🚫', 'text', { para: true, opt: true, ph: 'Behaviours to avoid, e.g. hiding bad news' }),
    f('instead', 'What to do instead', '✅', 'text', { para: true, opt: true, ph: 'The better behaviour / opposite value' }),
    f('why', 'Why it hurts', '⚠️', 'text', { para: true, opt: true }),
    f('story', 'An example / story', '📖', 'text', { para: true, opt: true, noCol: true }),
    f('rank', 'Rank', '🏆', 'number', { opt: true, ph: '1 = most important to avoid' }),
    f('opposite', 'Opposite (value)', '↔️', 'ref', { ref: 'val', rl: (r) => r.name, rimg: 'photo', none: '—', opt: true, search: true, filter: true }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️')], sort: 'rank', asc: true, unique: 'name', uniqueIn: 'biz',
    sections: [['📝 Main', ['name', 'photo', 'share', 'biz', 'meaning', 'opposite']], ['🗂️ Others', ['icon', 'does', 'instead', 'why', 'story', 'rank', 'tags', 'notes']]] },
  // 🎯 Marketing › Campaigns (Work mode): what you run to get customers, what it cost and what it brought in
  camp: { f: [f('name', 'Campaign', '🎯', 'text', { ph: 'e.g. Diwali offer, Launch week' }),
    { ...BIZ_F, l: 'For which business or job', noCol: false, filter: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]) },
    f('cstatus', 'Status', '🚦', 'select', { o: ['Planned', 'Running', 'Paused', 'Done'], none: '—', opt: true, filter: true, inline: true }),
    f('goalTxt', 'Goal', '🏁', 'text', { opt: true, ph: 'e.g. 100 new customers, 20 leads a week' }),
    f('chan', 'Channels', '📣', 'multi', { o: ['Instagram', 'Facebook', 'LinkedIn', 'X', 'YouTube', 'Google Ads', 'WhatsApp', 'Email', 'SMS', 'Flyers / offline', 'Influencers', 'Referrals'], opt: true, filter: true }),
    f('start', 'Starts', '▶️', 'date', { blank: true, opt: true }), f('end', 'Ends', '⏹️', 'date', { blank: true, opt: true }),
    f('budget', 'Budget', '💰', 'number', { m: true, opt: true }), f('spent', 'Spent so far', '💸', 'number', { m: true, opt: true }),
    f('leads', 'Leads', '🎯', 'number', { opt: true }), f('sales', 'Sales / customers', '🛒', 'number', { opt: true }),
    f('results', 'Results & learnings', '📈', 'text', { para: true, opt: true }),
    f('photo', 'Creative', '🖼️', 'file', { img: true, opt: true }),
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }),
    f('notes', 'Notes', '🗒️')], sort: 'start', asc: false,
    sections: [['📝 Main', ['name', 'biz', 'cstatus', 'goalTxt', 'chan', 'start', 'end', 'photo']], ['💰 Money & results', ['budget', 'spent', 'leads', 'sales', 'results']], ['🗂️ Other', ['__pics', 'notes']]] },
  // 🏭 Lists › Industry (Work): what kind of business an organization or yours is; offered in their Industry
  bnat: { f: [f('name', 'Industry', '🏭', 'text', { ph: 'e.g. Retailer, Cloud kitchen, Consultant' }), f('icon', 'Icon', '😀', 'text', { opt: true, noCol: true, ph: 'An emoji, e.g. 🏪' }),
    f('parent', 'Part of', '↳', 'ref', { ref: 'bnat', rl: (r: any) => `${r.icon ? r.icon + ' ' : ''}${r.name}`, none: '— (a main industry)', opt: true, search: true, noCol: true, noShow: true }),
    LINK_TWIN_F(['wcat', 'pcat'], 'bnat', 'a business or life area'),
    f('pref', 'Preference', '❤️', 'select', { o: ['Hate', 'Okay', 'Love'], none: '—', opt: true, filter: true, inline: true }),
    f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'parent', noScope: true },
  // 🧑‍💼 Lists › Roles (designations): each role in your businesses / jobs, what it does and needs; its people are the
  // contacts with that designation (and a role added here is suggested in their Designation)
  role: { f: [f('name', 'Role / designation', '🧑‍💼', 'text', { ph: 'e.g. Head chef, Sales executive' }),
    // 🖼️ its cover photo (gallery cards and its page)
    f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true }),
    f('roleGroup', 'Role group', '🗂️', 'combo', { from: [['role', 'roleGroup']], opt: true, filter: true, ph: 'Choose or type a group, e.g. Design' }),
    // 🏢 which business or job is optional, and shared across modes
    { ...BIZ_F, l: 'In which business or job', many: true, opt: true, noCol: false, filter: true, showWhen: undefined, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]) },
    { ...WCAT_F, l: 'Department (business area)', showWhen: undefined },
    f('level', 'Level (stage)', '🪜', 'multi', { o: ['Foundation', 'Mid', 'Large'], opt: true, filter: true }),
    f('reportsTo', 'Reports to', '⬆️', 'ref', { ref: 'role', rl: (r) => r.name, none: '—', opt: true, search: true }),
    f('need', 'People needed', '👥', 'number', { opt: true, ph: 'e.g. 2' }),
    // 🕘 / 🕔 / 🔁 when the role is active (same as + Add habit)
    ...REPEAT_F.filter((x: any) => x.n !== 'photo'),
    f('from', 'Start time', '🕘', 'time', { opt: true }),
    f('to', 'End time', '🕔', 'time', { opt: true, sameAs: ['toSame', 'from'] }),
    f('toSame', 'Same as start time', '🟰', 'checkbox', { noCol: true, noShow: true }),
    f('activities', 'Activities', '🧩', 'multi', { opts: (l) => activities(actLists(l)).map((a) => a.name), opt: true, filter: true, search: true }),
    f('status', 'Status', '🔖', 'select', { o: ['Need asap', 'Maybe', 'Not needed', 'have'], filter: true }),
    f('does', 'What they do', '📋', 'text', { para: true, opt: true, ph: 'Key responsibilities' }),
    f('skills', 'Skills needed', '🧠', 'links', { opt: true, filter: true, links: [['sk', 'title', '🛠️ Skill', 'photo']], legacyLinkNames: true, ph: 'Search your skills list' }),
    f('salMin', 'Minimum salary', '🔻', 'number', { m: true, opt: true, blank: true }),
    f('salCurrent', 'Current salary', '💰', 'number', { m: true, opt: true, blank: true }),
    // Keep the former upper salary value as Ideal salary for existing roles.
    f('salMax', 'Ideal salary', '🎯', 'number', { m: true, opt: true, blank: true }),
    f('isBud', 'Is it a budget also?', '💰', 'checkbox', { noCol: true, noShow: true }),
    f('bud', 'Budget item', '🔗', 'ref', { ref: 'bud', rl: (r) => r.name, rimg: 'photo', opt: true, search: true, noCol: true,
      none: 'Create a budget item', showWhen: ['isBud', ['on']], linkIf: (r) => !r.arch && !r.varOf }),
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }),
    f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', noScope: true,
    sections: [['📝 Main', ['name', 'photo', 'biz', 'roleGroup', 'wcat', 'level', 'reportsTo', 'need']], ['⏱️ Time', ['rec', 'mby', 'mnth', 'mwd', 'days', 'start', 'from', 'to', 'toSame', 'activities']], ['📋 The role', ['does', 'skills', 'salMin', 'salCurrent', 'salMax', 'isBud', 'bud']], ['🗂️ Other', ['notes']]] },
  // 📡 Marketing › Channels: where you reach customers, what each costs and brings in
  mchan: { f: [f('name', 'Channel', '📡', 'combo', {
      ph: 'Search software, organizations, or budget items, or type a channel',
      from: [['sw', 'name'], ['ven', 'name'], ['bud', 'name']],
      sl: (_row, source) => source === 'sw' ? '💻 Software' : source === 'ven' ? '🏢 Organization' : '💰 Budget item',
      suggestionLink: 'channelSource',
      suggestionPhotos: { sw: 'photo', ven: 'logo', bud: 'photo' },
    }),
    marketingCover(row => row.channelSource ?? (row.sw ? `sw:${row.sw}` : '')),
    f('mode', 'Online or offline', '🌐', 'select', { o: ['🌐 Online', '🏪 Offline'], none: '—', opt: true, filter: true }),
    { ...BIZ_F, l: 'For which business or job', noCol: false, filter: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]) },
    f('ctype', 'Type', '🧩', 'multi', { o: ['Owned (your own)', 'Paid', 'Earned (word of mouth, press)', 'Partner / referral', 'Offline'], opt: true, filter: true }),
    f('mstatus', 'Status', '🚦', 'select', { o: ['Active', 'Testing', 'Planned', 'Stopped'], none: '—', opt: true, filter: true, inline: true }),
    f('handle', 'Link / handle', '🔗', 'url', { opt: true, ph: 'e.g. https://instagram.com/…' }),
    f('cost', 'Cost a month', '💸', 'number', { m: true, opt: true }), f('leads', 'Leads a month', '🎯', 'number', { opt: true }), f('sales', 'Sales a month', '🛒', 'number', { opt: true }),
    f('aud', 'Reaches (target audience)', '👥', 'ref', { ref: 'aud', many: true, search: true, rl: (r) => r.name, opt: true, filter: true }),
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'biz' },
  // 🧭 Marketing › Touchpoints: every place a customer meets the business, on their journey from first hearing of it
  touch: { f: [f('name', 'Touchpoint', '🧭', 'text', { ph: 'e.g. Shop signboard, WhatsApp reply, Delivery packaging' }),
    { ...BIZ_F, l: 'For which business or job', noCol: false, filter: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]) },
    f('stage', 'Journey stage', '🪜', 'select', { o: ['Awareness', 'Consideration', 'Purchase', 'Experience / delivery', 'Retention', 'Advocacy'], ranked: true, none: '—', opt: true, filter: true }),
    f('chan', 'Channel', '📡', 'ref', {
      ref: 'mchan', rl: (r) => r.name, none: '—', opt: true, search: true, addNew: 'channel',
      refExtra: (list) => ([
        ['sw', '💻 Software'],
        ['ven', '🏢 Organization'],
      ] as const).flatMap(([key, label]) => list(key)
        .filter(row => !row.arch && row.name?.trim())
        .map((row): [string, string] => [`${key}:${row.id}`, `${row.name} · ${label}`])),
    }),
    f('owner', 'Who looks after it', '🙋', 'ref', { ref: 'con', rl: (r) => r.name, rimg: 'photo', none: '—', opt: true, search: true, addNew: 'contact' }),
    f('feel', 'What it should say / feel like', '💬', 'text', { para: true, opt: true }),
    f('rating', 'How good is it now', '⭐', 'select', { o: ['Great', 'OK', 'Needs work', 'Broken'], none: '—', opt: true, filter: true }),
    f('fix', 'To improve', '🛠️', 'text', { para: true, opt: true }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }), f('notes', 'Notes', '🗒️')], sort: 'stage', asc: true },
  // 🎯 Marketing › Target audience: who you're for (a persona each)
  aud: { f: [f('name', 'Audience / persona', '🎯', 'text', { ph: 'e.g. Busy office-goers, College students' }),
    { ...BIZ_F, l: 'For which business or job', noCol: false, filter: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]) },
    f('age', 'Age range', '🎂', 'text', { opt: true, ph: 'e.g. 22–35' }),
    f('gender', 'Gender', '⚧️', 'select', { o: ['Any', 'Mostly women', 'Mostly men'], none: '—', opt: true, filter: true }),
    f('where', 'Where they are', '📍', 'text', { opt: true, ph: 'e.g. Gurugram, Cyber City offices' }),
    ECON_F(),
    f('interests', 'Interests', '💡', 'chips', { opt: true, filter: true, from: [['aud', 'interests']], ph: 'e.g. fitness, home food' }),
    f('pains', 'Pain points', '😣', 'text', { para: true, opt: true, ph: 'What bothers them' }),
    f('wants', 'Goals and needs', '🎁', 'text', { para: true, opt: true }),
    f('buyingFactors', 'Buying factors and objections', '🛒', 'text', { para: true, opt: true }),
    f('hangout', 'Where they spend time', '📱', 'chips', { opt: true, filter: true, from: [['aud', 'hangout'], ['mchan', 'name']], ph: 'e.g. Instagram, Swiggy, office canteen' }),
    f('size', 'How many (estimate)', '👥', 'number', { opt: true }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }), f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name', uniqueIn: 'biz' },
  marketingTool: { f: [
    f('name', 'Tool', '🛠️', 'combo', {
      ph: 'Search organizations, software, or budget items, or type a tool',
      from: [['ven', 'name'], ['sw', 'name'], ['bud', 'name']],
      sl: (_row, source) => source === 'ven' ? '🏢 Organization' : source === 'sw' ? '💻 Software' : '💰 Budget item',
      suggestionLink: 'toolSource',
      suggestionPhotos: { sw: 'photo', ven: 'logo' },
    }),
    marketingCover(row => row.toolSource),
    { ...BIZ_F, l: 'For which business or job', noCol: false, filter: true, none: '—',
      refExtra: (list) => [[ALL_BIZ, ALL_BIZ_LABEL], ...list('wk').map((job): [string, string] => [`wk:${job.id}`, jobLabel(job)])] },
    f('url', 'Link', '🔗', 'url', { opt: true }),
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }),
    f('notes', 'Notes', '🗒️'),
  ], sort: 'name', asc: true },
  marketingKeyword: { f: [
    f('name', 'Keyword or search query', '🔍', 'text', { ph: 'e.g. catering, or catering near me' }),
    f('kind', 'Type', '🏷️', 'select', { o: ['Keyword', 'Search query'], filter: true, must: true }),
    { ...BIZ_F, l: 'For which business or job', noCol: false, filter: true, none: '—',
      refExtra: (list) => [[ALL_BIZ, ALL_BIZ_LABEL], ...list('wk').map((job): [string, string] => [`wk:${job.id}`, jobLabel(job)])] },
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }),
    f('notes', 'Notes', '🗒️'),
  ], sort: 'name', asc: true },
  // 😊 Lists › Feelings, mood & urges: how you feel through the day (one tap to log, details if you like)
  mood: { f: [f('date', 'Date', '📅', 'date'), f('time', 'Time', '🕘', 'time', { opt: true }), TOD_F('time'),
    f('mood', 'Mood', '😊', 'select', { o: MOODS, ranked: true, filter: true, pills: true }),
    f('feel', 'Feelings', '💭', 'multi', { o: FEELINGS, groups: FEELING_GROUPS, opt: true, filter: true }),
    f('energy', 'Energy', '⚡', 'select', { o: ['🔋 High', '🔆 OK', '🪫 Low'], none: '—', opt: true, filter: true }),
    f('why', 'What triggered it', '🔍', 'text', { opt: true, ph: 'e.g. a good workout, a tough meeting' }),
    // (no longer asked: what triggered it covers it; what was saved stays)
    f('doing', 'What I was doing', '🏃', 'text', { opt: true, hide: true, noCol: true, noShow: true }),
    f('plc', 'Where', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, search: true }),
    f('with', 'With', '👥', 'ref', { ref: 'con', many: true, search: true, rl: (r) => r.name, rimg: 'photo', opt: true }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }), f('notes', 'Notes', '🗒️')], sort: 'date', asc: false,
    sections: [['😊 How I feel', ['date', 'time', 'mood', 'feel', 'energy']], ['🔍 Why', ['why', 'plc', 'with']], ['🗂️ Other', ['photo', 'notes']]] },
  // 🌊 Lists › Feelings, mood & urges › Urges: an urge you felt (alcohol, TV…), how strong, and whether you gave in. No reminders.
  // 🌙 Lists › Sleep dream log (personal): last night's dreams, shown in that morning's journal (💭 What dream did I have last night?)
  // (What happened, Kind and Woke up feeling are no longer asked; what was saved stays)
  dream: { f: [f('title', 'Dream', '💭', 'text', { wide: true, para: true, ph: 'What you dreamt, e.g. Flying over the sea' }), f('date', 'Woke up on', '📅', 'date'),
    f('desc', 'What happened', '📝', 'text', { opt: true, hide: true, noCol: true, noShow: true }),
    f('kind', 'Kind', '🌙', 'text', { opt: true, hide: true, noCol: true, noShow: true }),
    f('wake', 'Woke up feeling', '🌅', 'text', { opt: true, hide: true, noCol: true, noShow: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'date', noScope: true,
    sections: [['📝 Main', ['title', 'date']], ['🗂️ Other', ['tags', 'notes']]] },
  // 🧱 Lists › Problems: what's going wrong in life or work, active or past (solved). A "no habit" (a habit to
  // stop, e.g. masturbation, smoking) is a problem too: kind 🚫 No habit
  prob: { f: [f('title', 'Problem', '🧱', 'text', { wide: true, para: true, ph: 'What’s wrong, e.g. I can’t stop scrolling at night' }),
    f('impact', 'Why it’s a problem?', '💬', 'text', { wide: true, opt: true, para: true, noCol: true }),
    // 🧩 the life area it's in (was 🗂️ Kind: what was saved there stays, not asked)
    f('area', 'Life area', '🧩', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', filter: true }),
    f('kind', 'Kind', '🗂️', 'text', { hide: true, noCol: true, noShow: true, opt: true }),
    f('photo', 'Photo', '🖼️', 'file', { img: true, opt: true }),
    f('status', 'Status', '🚦', 'select', { o: PROB_STATUS, filter: true, inline: true }),
    f('sev', 'How bad', '🚨', 'select', { o: ['Low', 'Medium', 'High'], none: '—', opt: true, filter: true, inline: true, ranked: true }),
    f('since', 'Since', '📅', 'date', { blank: true, opt: true }),
    f('end', 'Solved on', '🏁', 'date', { blank: true, opt: true, showWhen: ['status', PROB_STATUS.slice(1)] }),
    ...SIDE_F(),
    f('cause', 'Why it happens', '🔍', 'text', { opt: true, para: true, noCol: true, ph: 'Triggers, causes, e.g. phone in bed' }),
    f('plan', 'What I’m doing about it', '🛠️', 'text', { opt: true, para: true, noCol: true, ph: 'e.g. Phone charges outside the bedroom' }),
    // 🎯 the habit it was made from (a habit ticked "Is it a problem also?"), not asked in the form
    f('fromHab', 'From habit', '🎯', 'text', { hide: true, noCol: true, noShow: true, opt: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }), f('notes', 'Notes', '🗒️', 'text', { opt: true })], sort: 'since',
    sections: [['📝 Main', ['title', 'impact', 'area', 'status', 'sev', 'since', 'end']], ['👥 Personal or work', ['share', 'biz']], ['🛠️ Dealing with it', ['cause', 'plan']], ['🗂️ Other', ['photo', 'tags', 'notes']]] },
  urge: { f: [f('date', 'Date', '📅', 'date'), f('time', 'Time', '🕘', 'time', { opt: true }), TOD_F('time'),
    f('what', 'Urge', '🌊', 'combo', { o: URGES, from: [['urge', 'what']], filter: true, ph: 'e.g. Alcohol, Watch TV' }),
    f('strength', 'How strong', '🔥', 'select', { o: ['1 Mild', '2', '3 Strong', '4', '5 Overwhelming'], none: '—', opt: true, filter: true }),
    f('outcome', 'What I did', '🎯', 'select', { o: URGE_OUTCOMES, none: '—', opt: true, filter: true, pills: true }),
    f('why', 'What triggered it', '🔍', 'text', { opt: true, ph: 'e.g. bored, stressed, alone at night' }),
    f('mood', 'Mood then', '😊', 'select', { o: MOODS, none: '—', opt: true }),
    f('plc', 'Where', '📍', 'ref', { ref: 'plc', rl: (r) => r.title, rimg: 'photo', none: '—', opt: true, search: true }),
    f('notes', 'Notes', '🗒️')], sort: 'date', asc: false,
    sections: [['🌊 The urge', ['date', 'time', 'what', 'strength', 'outcome']], ['🔍 Why', ['why', 'mood', 'plc']], ['🗂️ Other', ['notes']]] },
  // ⚔️ Lists › Competitors (Work mode): the businesses you compete with, what they offer and charge, for competitive analysis
  // ✨ Lists › Features (work): the features of your products / businesses, from idea to release
  feat: { f: [f('title', 'Feature', '✨', 'text', { wide: true, ph: 'e.g. Dark mode, Export to Excel, UPI payments' }),
    // 📝 what the feature is and how it works
    f('desc', 'Description', '📝', 'text', { para: true, opt: true, ph: 'What it does and how it works' }),
    // 🏢 a business, or 💼 a job (its product)
    f('biz', 'Product / business / job', '🏢', 'ref', { ref: 'biz', many: true, search: true, rl: (r) => r.name, rimg: 'logo', opt: true, filter: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string]) }),
    // 🖼️ a cover photo for the feature (a screenshot or mock-up)
    f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true }),
    f('status', 'Status', '🔖', 'select', { o: FEAT_STATUS, filter: true }),
    f('prio', 'Priority', '🚦', 'select', { o: ['Must have', 'Should have', 'Nice to have'], ranked: true, none: '—', opt: true, filter: true }),
    f('effort', 'Effort', '🏋️', 'select', { o: ['Small', 'Medium', 'Large', 'Extra large'], ranked: true, none: '—', opt: true, filter: true }),
    f('req', 'Requested by', '🙋', 'text', { opt: true, ph: 'Customers, the team, you…' }),
    f('why', 'Why / value to users', '🎯', 'text', { para: true, opt: true, ph: 'The problem it solves, who it helps' }),
    f('target', 'Target date', '📅', 'date', { opt: true }),
    f('rel', 'Released on', '🚀', 'date', { opt: true, showWhen: ['status', ['Released']] }),
    f('ver', 'Version', '🔢', 'text', { opt: true, ph: 'e.g. v2.3' }),
    f('spec', 'Spec / link', '🔗', 'url', { opt: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }),
    // always work: shown in 💼 Work (and All), never in 👤 Personal
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }),
    f('notes', 'Notes', '🗒️')],
    sections: [
      ['📝 Main', ['title', 'photo', 'biz', 'status', 'prio', 'effort']],
      ['🎯 Why & when', ['req', 'why', 'target', 'rel', 'ver', 'spec']],
      ['🗂️ Other', ['__pics', 'tags', 'notes']],
    ] },
  comp: { f: [f('name', 'Competitor', '⚔️', 'text', { ph: 'e.g. Zomato, a rival studio down the road' }),
    f('logo', 'Logo', '🖼️', 'file', { img: true, opt: true }),
    f('biz', 'Competes with (business / job)', '🏢', 'ref', { ref: 'biz', many: true, search: true, rl: (r) => r.name, rimg: 'logo', opt: true, filter: true, refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) }),
    f('source', 'Source', '🔗', 'text', { hide: true, noCol: true, noShow: true }),
    f('ctype', 'Type', '🎯', 'select', { o: ['Direct', 'Indirect', 'Substitute', 'Potential / new entrant'], none: '—', opt: true, filter: true }),
    f('threat', 'Threat level', '🚨', 'select', { o: ['High', 'Medium', 'Low'], ranked: true, none: '—', opt: true, filter: true }),
    f('web', 'Website', '🔗', 'url', { opt: true }),
    f('social', 'Social / app links', '📱', 'text', { opt: true, ph: 'Instagram, LinkedIn, Play Store… (one per line or comma)' }),
    f('city', 'Based in', '🏙️', 'combo', { opt: true, filter: true, from: [['comp', 'city']], ph: 'e.g. Gurugram' }),
    f('founded', 'Founded (year)', '📅', 'number', { opt: true, ph: 'e.g. 2015' }),
    f('size', 'Team size', '👥', 'select', { o: ['Just the founder', '2–10', '11–50', '51–200', '201–1,000', '1,000+'], ranked: true, none: '—', opt: true, filter: true }),
    f('rev', 'Revenue a year (estimate)', '💰', 'number', { m: true, opt: true }),
    f('funding', 'Funding raised', '🏦', 'number', { m: true, opt: true }),
    f('mshare', 'Market share (%)', '📊', 'number', { opt: true, ph: 'e.g. 12' }),
    f('offer', 'Products / services', '📦', 'chips', { opt: true, filter: true, from: [['comp', 'offer']], ph: 'e.g. Delivery, Dine-in' }),
    f('price', 'Price position', '🏷️', 'select', { o: ['Budget', 'Mid-range', 'Premium', 'Luxury'], ranked: true, none: '—', opt: true, filter: true }),
    f('pricing', 'Pricing', '💲', 'text', { opt: true, ph: 'e.g. ₹499 a month, 10% commission' }),
    f('cust', 'Target customers', '🧑‍🤝‍🧑', 'text', { opt: true, ph: 'Who they sell to' }),
    f('chan', 'Sales channels', '🛒', 'multi', { o: ['Online / website', 'App', 'Marketplace', 'Retail store', 'Direct sales', 'Partners / resellers', 'Social media'], opt: true, filter: true }),
    f('seen', 'Last reviewed', '🔍', 'date', { blank: true, opt: true }),
    f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true }),
    // always work: shown in 💼 Work (and All), never in 👤 Personal
    f('side', 'Side', '💼', 'text', { hide: true, noCol: true, noShow: true }),
    f('notes', 'Notes', '🗒️')], sort: 'name', asc: true, unique: 'name',
    sections: [
      ['📝 Main', ['name', 'logo', 'biz', 'ctype', 'threat', 'web', 'social', 'city', 'founded', 'size', 'seen']],
      ['📈 Market & offer', ['offer', 'price', 'pricing', 'cust', 'chan', 'mshare', 'rev', 'funding']],
      ['🗂️ Other', ['__pics', 'tags', 'notes']],
    ] },
  idea: { f: [
    f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
    { ...BIZ_F, l: 'Which job or business', many: true, search: true, ph: 'Search your businesses and jobs', noCol: false, filter: true, none: '—', showWhen: ['share', ['Work', 'Both']], refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
    f('area', 'Life area', '🧩', 'select', { vic: PROD_VIC, opts: PROD_OPTS, none: '—', opt: true, filter: true, hideWhen: ['share', ['Work']] }),
    { ...WCAT_F, showWhen: ['share', ['Work', 'Both']] as [string, string[]] },
    f('date', 'Date', '📅', 'date'), f('title', 'Idea', '💡'), f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, bare: true, noCol: true }), f('itype', 'Type', '🏷️', 'select', { o: ['Business', 'App / Software', 'Project', 'Content', 'Personal', 'Other'] }), f('status', 'Status', '🔖', 'select', { o: ['New', 'Exploring', 'In progress', 'Done', 'Dropped'] }), f('notes', 'Notes', '🗒️')], sort: 'date' },

  decision: { f: [
    f('title', 'Decision', '⚖️', 'text', { para: true, ph: 'Write the decision · Shift + Enter for a new line' }),
    f('photo', 'Cover photo', '🖼️', 'file', { img: true, opt: true, bare: true }),
    f('pros', 'Pros', '👍', 'text', { para: true, opt: true }),
    f('cons', 'Cons', '👎', 'text', { para: true, opt: true }),
  ], sort: 'id' },

  orgPurpose: { f: [
    f('name', 'Purpose', '🎯', 'text', { ph: 'e.g. Vegetables, packaging, custom printing' }),
    f('organizations', 'Organizations', '🏢', 'ref', {
      ref: 'ven', rl: (org) => org.name, rimg: 'logo',
      many: true, search: true, opt: true, none: 'Search organizations…',
    }),
    f('owner', 'Business or job', '💼', 'text', { hide: true, noCol: true, noShow: true }),
  ], sort: 'name', asc: true, unique: 'name', uniqueIn: 'owner' },

  ven: {
    name: 'name',
    f: [
      // asked first: personal, a business's (Which business: its own tab), or both
      f('share', 'Related to', '👥', 'select', { o: ['Personal', 'Work', 'Both'], filter: true }),
      { ...BIZ_F, l: 'Which business or job', many: true, showWhen: ['share', ['Work', 'Both']], needWhen: (fd) => fd.get('orgType') !== 'Government' && ['Work', 'Both'].includes(String(fd.get('share') || '')), refExtra: (l) => l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]) },
      // 🧩 the business area it serves (Lists › Areas › a business area's page lists it under Vendors)
      { ...WCAT_F, showWhen: ['share', ['Work', 'Both']] as [string, string[]] },
      // 🎯 where it stands as a lead (Lists › Organization › Leads / Customers); replaces the Lead? and Customer? ticks
      f('lstat', 'Lead status', '🎯', 'select', { o: LEAD_STATUS, none: '—', opt: true, filter: true, showWhen: ['share', ['Work', 'Both']], vic: (_l, v) => leadIc(v) }),
      // (no longer asked: what was ticked still counts, see leadStatus)
      f('isLead', 'Lead?', '🎯', 'checkbox', { hide: true, noCol: true, noShow: true }),
      f('isCust', 'Customer?', '🛒', 'checkbox', { hide: true, noCol: true, noShow: true }),
      f('name', 'Name', '🏪', 'combo', { from: OWN_WORK, ph: 'Type a name, or pick a business or job of yours' }), f('logo', 'Logo', '🏷️', 'file', { img: true, opt: true, fallbackIc: (l, r) => catIcon(l(FIN_CATS_KEY), r.vcat) || '🏪' }), // a work vendor picks from the business categories and the Work categories (Settings › Business); one for Both, from those and the personal ones too
      f('notIntReason', 'Why not interested?', '🤔', 'combo', { o: ['High price', 'Not useful', 'Other (custom)'], opt: true, filter: true, showWhen: ['lstat', ['Not interested']], ph: 'Pick a reason or type your own' }),
      f('orgType', 'Organization type', '🏢', 'select', { o: ['Company (for profit)', 'Government', 'NGO', 'Other', 'N/A'], none: 'Select type', must: true, filter: true }),
      f('orgSize', 'Organization size', '📏', 'select', { o: ['Micro (1-9 people)', 'Small (10-49)', 'Medium (50-249)', 'Large (250-999+)', 'MNC / Conglomerate (1,000-100,000+)'], none: '—', opt: true, filter: true }),
      IS_IT_F(),
      f('vcat', 'Category', '🏷️', 'select', { ...FIN_CAT_SEL, alt: { when: ['share', ['Work', 'Both']], opts: (l, dep) => catOptions(uniqByName([...(dep === 'Both' ? l(FIN_CATS_KEY) : []), ...bizCatList(l), ...l(WORK_CATS_KEY)])), vic: (l, v) => catIcon(l(FIN_CATS_KEY), v) || catIcon(bizCatList(l), v) || catIcon(l(WORK_CATS_KEY), v) }, formOpts: (l, values) => {
        const share = String(values.get('share') || 'Personal'), scopes = selectedBizScopes(values);
        return catOptions(uniqByName([...(share === 'Both' ? l(FIN_CATS_KEY) : share === 'Work' ? [] : l(FIN_CATS_KEY)), ...(share === 'Work' || share === 'Both' ? bizCatList(l, scopes) : []), ...(share === 'Work' || share === 'Both' ? l(WORK_CATS_KEY) : [])]));
      } }),
      // ⭐ a vendor you'd rather buy from: starred on the cards (and first there), and a filter
      // 🏭 what kind of business it is (pick or type your own; past ones suggested)
      // 🤝 where you stand with them: ✅ Active (working with us), 🛟 Backup (can work with), ⛔ Rejected (not working with)
      f('vstatus', 'Status', '🤝', 'select', { o: ['Active', 'Backup', 'Rejected'], vic: (_l, v) => ({ Active: '✅', Backup: '🛟', Rejected: '⛔' } as Record<string, string>)[v] || '', none: '—', opt: true, filter: true, inline: true }),
      // 🌐 its social pages (opened from the card and table)
      f('ig', 'Instagram', '📸', 'url', { opt: true, noCol: true, ph: 'https://instagram.com/…' }),
      f('xl', 'X (Twitter)', '𝕏', 'url', { opt: true, noCol: true, ph: 'https://x.com/…' }),
      f('li', 'LinkedIn', '💼', 'url', { opt: true, noCol: true, ph: 'https://linkedin.com/company/…' }),
      f('bnature', 'Industry', '🏭', 'chips', { opt: true, filter: true, o: BIZ_NATURES, from: [['bnat', 'name'], ['ven', 'bnature']], ph: 'e.g. Retailer, Manufacturer (one or more)', create: 'industry', createAs: [['bnat', '🏭 a new industry (Lists › Industry)']] }),
      f('pref', 'Preferred?', '⭐', 'checkbox', { filter: true }),
      // 🏢 been to its office (or shop) yourself, and when
      f('offVis', 'Office visited?', '🏢', 'checkbox', { filter: true }),
      f('offVisOn', 'Visited on', '📅', 'date', { blank: true, opt: true, showWhen: ['offVis', ['on']] }),
      // your own labels (wholesale, online, near home…): typed freely, past ones suggested, and a filter
      f('tags', 'Tags', '🔖', 'tags', { opt: true, filter: true, ph: 'Type a tag and press Enter, e.g. wholesale, online' }),
      f('web', 'Website', '🔗', 'url', { opt: true }), f('phone', 'Contact', '📞', 'text', { opt: true }), f('refName', 'Reference name', '👤', 'text', { opt: true, ph: 'Who referred or contact person name' }), f('phone2', 'Secondary contact', '☎️', 'text', { opt: true, ph: 'Another phone number' }), f('email', 'Email', '✉️', 'email', { opt: true }),
      f('addr', 'Address', '📍', 'text', { opt: true, ph: 'Search an address or place', maps: true }),
      // 🏘️ the sector / locality it's in, from Lists › Places › Sector / locality (a new name adds it there)
      f('sect', 'Sector / locality', '🏘️', 'ref', { ref: 'sect', rl: sectLabel, rimg: 'photo', none: '—', opt: true, filter: true, search: true, addNew: 'sector' }),
      // 🏢 the office building it's in, from Lists › Places › Office buildings (a new name adds it there)
      f('bldg', 'Office building', '🏢', 'ref', { ref: 'bldg', rl: sectLabel, rimg: 'photo', none: '—', opt: true, filter: true, search: true, addNew: 'office building' }),
      // a vendor that's also a software (e.g. Canva): it shows in Lists › Software too, with its name, logo, website and platforms
      f('isSw', 'Is it a software also?', '💻', 'checkbox'),
      f('plat', 'Platform type', '📱', 'multi', { o: PLATS, opt: true, showWhen: ['isSw', ['on']] }),
      f('arch', 'Archived', '🗄️', 'checkbox', { opt: true, noCol: true, noShow: true, mini: true }),
      f('notes', 'Notes', '🗒️'),
    ],
    sort: 'name',
    unique: 'name', // 🏢 no two organizations / vendors with the same name (any case or spacing)
    asc: true,
    // the add / edit form in two boxes: who they are, and the rest
    sections: [
      ['📝 Main', ['name', 'orgType', 'orgSize', 'isit', 'logo', 'share', 'biz', 'wcat', 'vstatus', 'lstat', 'notIntReason', 'vcat', 'bnature', 'pref', 'offVis', 'offVisOn']],
      ['🌐 Social media', ['ig', 'xl', 'li']],
      ['🗂️ Other', ['addr', 'sect', 'bldg', 'web', 'phone', 'refName', 'phone2', 'email', 'isSw', 'plat', 'tags', '__pics', 'notes', 'arch']],
    ],
  },

  /* ---------- Feedback ---------- */
  fb: { f: [f('date', 'Date', '📅', 'date'), f('title', 'Feature title', '💡'), f('area', 'Area', '🧭', 'select', { o: AREAS }), f('notes', 'Description', '🗒️')], sort: 'date', done: true },
  bug: { f: [f('date', 'Date', '📅', 'date'), f('title', 'Bug title', '🐞'), f('area', 'Area', '🧭', 'select', { o: AREAS }), f('sev', 'Severity', '🚨', 'select', { o: ['Low', 'Medium', 'High', 'Critical'] }), f('notes', 'Steps to reproduce', '🧪')], sort: 'date', done: true },
};
/** ⏰ When work ends, from the schedule: the latest end of an activity named Work / Office / Job / Shift / Duty (e.g. 18:00). */
export function workEndTime(list: (k: string) => any[]): string {
  const ends = [...list('schi'), ...list('sch')].filter((r: any) => /\b(work|office|job|shift|duty)\b/i.test(String(r.title || '')) && /^\d{2}:\d{2}/.test(String(r.to || ''))).map((r: any) => String(r.to).slice(0, 5));
  return ends.sort().pop() || '';
}
// ⏰ a new goal / to-do starts with its deadline time and end time at the end of work (from the schedule), until changed
C.goal.addDefs = (l) => { const t = workEndTime(l); return t ? { byT: t, to: t } : {}; };
C.todo.addDefs = (l) => { const t = workEndTime(l); return t ? { dueT: t, to: t } : {}; };
// ↳ a goal whose Type is Todo has no sub-goals
C.goal.subsHideWhen = ['kind', ['Todo']];
// 🎓 a word's subjects stay in the list view even with ℹ️ details hidden
C.word.keepInfo = ['subj'];
// 🔤 Words open A → Z (the sort picked before this is forgotten once)
C.word.defSort = 'az';
// 🔤 Words are one list for every mode (👤 Personal, 💼 Work, 🗂️ All), like an encyclopedia: noScope above
// 🏢 Which business / job is required whenever a row is Work (or Both): wherever that picker shows for 👥 Related to
Object.values(C).forEach((c) => c.f.forEach((f) => {
  if (f.n === 'biz' && f.showWhen?.[0] === 'share' && !f.needWhen) { const vals = f.showWhen[1]; f.needWhen = (fd) => vals.includes(String(fd.get('share') || '')); }
}));

// 🗂️ every "Which business / job" pick (several allowed) also offers All: the row then counts for each business and job
Object.values(C).forEach((c) => c.f.forEach((fld) => {
  if (fld.ref !== 'biz' || !fld.many) return;
  const own = fld.refExtra;
  fld.refExtra = (l) => [[ALL_BIZ, ALL_BIZ_LABEL], ...(typeof own === 'function' ? own(l) : own || [])];
}));

// 🎨 A variation keeps these fields when its parent item changes.
export const BUD_VAR_OWN = [
  'varOf', 'varType', 'varValue', 'photo', 'color', 'material', 'arch', 'log',
  'dimL', 'dimW', 'dimH', 'dimU', 'gross', 'tare', 'wt', 'wtU',
  'vol', 'netVol', 'volU', 'baseUnit', 'baseQty', 'buyUnit', 'buyQty', 'buyQtyWork', 'buyPrice', 'basePrice', 'yieldPercent', 'pricePerBaseUnit', 'cur',
];
export const BUD_VAR_LOCK = C.bud.f.map((x) => x.n).filter((n) => !BUD_VAR_OWN.includes(n));
C.bud.f.find((x) => x.n === 'varOf')!.pull!.lock = BUD_VAR_LOCK;

// 🦉 Ideal schedule (night owl): a second ideal day, for when you keep late hours; the same fields as the (early morning)
// one, its own activities (its Same steps as points within it; Track it as a habit isn't asked here)
C.scho = { ...C.schi, f: C.schi.f.map((x) => (x.n === 'stepsOf' ? { ...x, ref: 'scho' } : x.n === 'isHab' ? { ...x, hide: true, noCol: true, noShow: true } : x)), sections: C.schi.sections!.map(([t, ns]) => [t, ns.filter((n) => n !== 'isHab')] as [string, string[]]) };
// ✨ Ideal schedule (early morning) (assisted): a third ideal day, for days when someone helps (a helper, cook, driver, assistant): the same
// fields, its own activities
C.scha = { ...C.schi, f: C.schi.f.map((x) => (x.n === 'stepsOf' ? { ...x, ref: 'scha' } : x.n === 'isHab' ? { ...x, hide: true, noCol: true, noShow: true } : x)), sections: C.schi.sections!.map(([t, ns]) => [t, ns.filter((n) => n !== 'isHab')] as [string, string[]]) };
// 💪 Ideal schedule (early morning) (self-dependent): a fourth ideal day, for days you do everything yourself (no help)
C.schs = { ...C.schi, f: C.schi.f.map((x) => (x.n === 'stepsOf' ? { ...x, ref: 'schs' } : x.n === 'isHab' ? { ...x, hide: true, noCol: true, noShow: true } : x)), sections: C.schi.sections!.map(([t, ns]) => [t, ns.filter((n) => n !== 'isHab')] as [string, string[]]) };
C.schos = { ...C.schi, f: C.schi.f.map((x) => (x.n === 'stepsOf' ? { ...x, ref: 'schos' } : x.n === 'isHab' ? { ...x, hide: true, noCol: true, noShow: true } : x)), sections: C.schi.sections!.map(([t, ns]) => [t, ns.filter((n) => n !== 'isHab')] as [string, string[]]) };
C.schsn = { ...C.schi, f: C.schi.f.map((x) => (x.n === 'stepsOf' ? { ...x, ref: 'schsn' } : x.n === 'isHab' ? { ...x, hide: true, noCol: true, noShow: true } : x)), sections: C.schi.sections!.map(([t, ns]) => [t, ns.filter((n) => n !== 'isHab')] as [string, string[]]) };
// ⏱️ Temporary schedule: its own activities and times, like the other ideal day plans
C.scht = { ...C.schi, f: C.schi.f.map((x) => (x.n === 'stepsOf' ? { ...x, ref: 'scht' } : x.n === 'isHab' ? { ...x, hide: true, noCol: true, noShow: true } : x)), sections: C.schi.sections!.map(([t, ns]) => [t, ns.filter((n) => n !== 'isHab')] as [string, string[]]) };
C.workScheduleActivity = {
  ...C.schi,
  f: [
    ...C.schi.f.filter((field) => !['biz', 'cat', 'isHab', 'stepsOf'].includes(field.n)).map((field) =>
      field.n === 'share' ? { ...field, hide: true, noCol: true, noShow: true, filter: false } : field),
    f('scheduleId', 'Schedule tab', '', 'text', { hide: true, noCol: true, noShow: true }),
  ],
};
// 🧭 every Places tab asks a place's visit status, near the top (📍 Places has its own, with its tabs)
(['sect', 'road', 'bldg', 'soc', 'hotel', 'banq', 'pg', 'school', 'mall', 'metro', 'chowk', 'cowork'] as const).forEach((k) => {
  const c = C[k];
  if (!c || c.f.some((x) => x.n === 'status')) return;
  const visit = f('status', 'Visit status', '🧭', 'select', { o: VISIT_STATUS, none: '—', opt: true, filter: true });
  // after the economic class when it comes right after the name, else right after the name
  const at = c.f[1]?.n === 'eclass' ? 2 : 1;
  c.f = [...c.f.slice(0, at), visit, ...c.f.slice(at)];
  if (c.sections?.length) c.sections = c.sections.map(([t, ns], i) => { if (i) return [t, ns] as [string, string[]]; const j = ns[1] === 'eclass' ? 2 : 1; return [t, [...ns.slice(0, j), 'status', ...ns.slice(j)]] as [string, string[]]; });
});

C.nm = {
  f: C.con.f.filter((x) => !['followEvery', 'followOn', 'edu', 'side', 'arch', 'rel', 'prel', 'close', 'fatherOf', 'motherOf', 'childOf', 'sibOf', 'spouse', 'metOnline', 'met', 'metAt', 'via', 'meetSource', 'meetOrg', 'last', 'biz', 'bizRel', 'addr', 'isVen', 'isLead', 'isCust', 'custOf'].includes(x.n)).flatMap((x) =>
    x.n === 'photo'
      ? [x, f('roles', 'Known as', '🎭', 'multi', { o: NOT_MET_ROLES, opt: true, search: true }),
          f('known', 'Known for', '🏆', 'chips', { opt: true, noShow: true, from: [['bk', 'title'], ['mv', 'title'], ['dcm', 'title'], ['mus', 'title'], ['crs', 'title'], ['video', 'title'], ['pod', 'title'], ['blog', 'title'], ['wser', 'title']], ph: 'Search your books, movies, songs, podcasts… or type a title' })]
      : [x]
  ),
  sort: 'name',
  asc: true,
};

/* ---------- Navigation tree ---------- */

// `group` puts a small heading (e.g. "Life Areas") above the item in the sidebar; `sub` groups items within it (e.g. Time)
export type NavItem = { k: string; t: string; i: string; subs: { k: string; t: string; g?: string; scope?: 'life' | 'work'; hideIn?: 'life' | 'work' }[]; hrAfter?: boolean; group?: string; sub?: string; scope?: 'life' | 'work' }; // scope: only shown in 👤 Personal / 💼 Work (and 🗂️ All)

export const NAV: NavItem[] = [
  { k: 'home', t: 'Overview', i: '🏠', subs: [{ k: 'x', t: 'Overview' }], hrAfter: true },
  { k: 'fin', t: 'Finance', i: '💰', group: 'Areas', subs: [{ k: 'overview', t: 'Overview' }, { k: 'stmt', t: 'Statements', hideIn: 'life' }, { k: 'exp', t: 'Expenses' }, { k: 'inc', t: 'Money In' }, { k: 'out', t: 'Money Out' }, { k: 'banks', t: 'Banks' }, { k: 'cash', t: 'Cash' }, { k: 'budget', t: 'Budget' }, { k: 'sav', t: 'Savings' }, { k: 'cats', t: 'Categories' }, { k: 'debt', t: 'Debt' }, { k: 'invest', t: 'Investments' }, { k: 'goal', t: 'Earnings' }, { k: 'salesForecast', t: 'Sales Forecast' }] },
  { k: 'diet', t: 'Diet', i: '🥗', scope: 'life', subs: [{ k: 'x', t: 'Diet' }] },
  { k: 'health', t: 'Physical', i: '🏃', scope: 'life', subs: [{ k: 'x', t: 'Physical' }] },
  { k: 'work', t: 'Work', i: '💼', scope: 'work', subs: [{ k: 'wk', t: 'Job' }, { k: 'frl', t: 'Profession / Freelance' }, { k: 'biz', t: 'Business' }] },
  { k: 'mkt', t: 'Marketing', i: '📣', scope: 'work', subs: [{ k: 'x', t: 'Marketing' }] },
  // 📊 Overview first; Quotes moved here from Lists
  { k: 'study', t: 'Study', i: '📚', subs: [{ k: 'ov', t: 'Overview' }, { k: 'word', t: 'Words' }, { k: 'subj', t: 'Subjects' }, { k: 'sk', t: 'Skills' }, { k: 'edu', t: 'Formal Educational Institutes' }, { k: 'qt', t: 'Quotes' },
    { k: 'bk', t: 'Books', g: 'Learning resources' }, { k: 'video', t: 'Videos', g: 'Learning resources' }, { k: 'crs', t: 'Courses', g: 'Learning resources' }, { k: 'mus', t: 'Favourite Music', g: 'Learning resources', hideIn: 'work' }, { k: 'mv', t: 'Movies', g: 'Learning resources' }, { k: 'wser', t: 'Web series', g: 'Learning resources' }, { k: 'dcm', t: 'Documentaries', g: 'Learning resources' }, { k: 'pod', t: 'Podcasts', g: 'Learning resources' }, { k: 'blog', t: 'Blogs', g: 'Learning resources' }] },
  // (no All Contacts tab: My Contacts, then Figures, people you haven't met: authors, musicians…)
  { k: 'rel', t: 'Relationships', i: '👥', subs: [{ k: 'contacts', t: 'My Contacts' }, { k: 'peopleLog', t: 'People logger' }, { k: 'notmet', t: 'Figures' }, { k: 'team', t: 'Team', scope: 'work' }, { k: 'leads', t: 'Leads', scope: 'work' }, { k: 'customers', t: 'Customers', scope: 'work' }, { k: 'designations', t: 'Designations', scope: 'work' }, { k: 'settings', t: 'Settings' }], hrAfter: true },
  // goals: the long view (what you're aiming for over years), above Todo's day-to-day
  { k: 'goals', t: 'Vision and Goals', i: '🏔️', group: 'Productivity', subs: [{ k: 'x', t: 'Vision and Goals' }] },
  { k: 'habits', t: 'Habit Tracker', i: '🔁', subs: [{ k: 'x', t: 'Tracker' }] },
  { k: 'jr', t: 'Journal', i: '📓', scope: 'life', subs: [{ k: 'x', t: 'Journal' }] }, // personal: not in 💼 Work mode
  // time: what's on when, and where it went
  { k: 'cal', t: 'Calendar', i: '📅', sub: 'Time', subs: [{ k: 'x', t: 'Calendar' }] },
  { k: 'sched', t: 'Schedule', i: '🗓️', sub: 'Time', subs: [{ k: 'ideal', t: 'Schedule' }] },
  { k: 'timer', t: 'Time Logger', i: '⏱️', sub: 'Time', subs: [{ k: 'x', t: 'Time Logger' }], hrAfter: true }, // (📱 App usage is a tab inside it)
  // the things you own (Belongings) are grouped at the end, under their heading
  { k: 'lists', t: 'Lists', i: '📋', group: 'Archive', subs: [
    { k: 'ov', t: 'Overview' }, { k: 'database', t: 'Database list' }, { k: 'lifeLeft', t: 'Life left & coming' }, { k: 'area', t: 'Areas' }, { k: 'val', t: 'Values' }, { k: 'uval', t: 'Un-values' }, { k: 'pw', t: 'Passwords' }, { k: 'idea', t: 'Ideas' }, { k: 'decision', t: 'Decisions' }, { k: 'weak', t: 'Weaknesses', hideIn: 'work' }, { k: 'act', t: 'Activity list' }, { k: 'activityAchievementLog', t: 'Activity , Failures & Achievements Logger' }, { k: 'mood', t: 'Feelings, mood & urges', hideIn: 'work' }, { k: 'dream', t: 'Sleep dream log', hideIn: 'work' }, { k: 'prob', t: 'Problems' }, { k: 'tags', t: 'Custom tags' }, { k: PRODCAT_KEY, t: 'Product Categories' }, { k: 'comp', t: 'Competitors', scope: 'work' }, { k: 'feat', t: 'Features', scope: 'work' }, { k: 'role', t: 'Roles (designations)' }, { k: 'bnat', t: 'Industry', scope: 'work' },
    { k: 'skin', t: 'Skin care', g: 'Belongings', hideIn: 'work' }, { k: 'cloth', t: 'Grooming', g: 'Belongings', hideIn: 'work' }, { k: 'sw', t: 'Software', g: 'Belongings' }, { k: 'bag', t: 'Bags (Storage)', g: 'Belongings', hideIn: 'work' }, { k: 'ven', t: 'Organization', g: 'Belongings' },
  ] },
  // 📍 Places (was Lists › Places) and, at work, 🏢 Organization (also in Lists) have their own place under Archive
  { k: 'places', t: 'Places', i: '📍', subs: [{ k: 'x', t: 'Places' }] },
  { k: 'org', t: 'Organization', i: '🏢', scope: 'work', subs: [{ k: 'x', t: 'Organization' }] },
  { k: 'notes', t: 'Notes', i: '📝', subs: [{ k: 'x', t: 'Notes' }] },
  { k: 'photos', t: 'Photos', i: '🖼️', subs: [{ k: 'x', t: 'Photos' }] },
  { k: 'docs', t: 'Docs', i: '🗂️', subs: [{ k: 'x', t: 'Docs' }], hrAfter: true },
  { k: 'feedback', t: 'Feedback', i: '💬', subs: [{ k: 'fb', t: 'Suggest a Feature' }, { k: 'bug', t: 'Report a Bug' }] },
  { k: 'profile', t: 'Profile', i: '🙋', subs: [{ k: 'x', t: 'Profile' }] },
  { k: 'set', t: 'Settings', i: '⚙️', subs: [{ k: 'x', t: 'Settings' }] },
];

/* ---------- 🗂️ All · 👤 Personal · 💼 Work (Personal is stored as 'life') ----------
 * The switch at the top of the sidebar filters every list that says whether a row is personal or work: a contact's
 * Personal / Professional side, a business or job link (`biz`, `work`), "Related to" Work (`share`), or the Work life
 * area (`cat` / `area`). Lists without any of these show everything whatever the switch.
 */
export type Scope = 'all' | 'life' | 'work';
const lifeArea = (f: Field) => (f.n === 'cat' || f.n === 'area') && (f.opts === PROD_OPTS || f.vic === PROD_VIC);
/** The lists with a life-area field, and which field it is (e.g. todo → cat, word → area). */
export const lifeAreaFields = (): [string, string][] => Object.entries(C).flatMap(([k, c]) => c.f.filter(lifeArea).map((f) => [k, f.n] as [string, string]));
/** Whether a list's rows can be told apart as Life or Work. */
export const hasScope = (c: Collection) => !c.noScope && c.f.some((f) => ['side', 'biz', 'share', 'work'].includes(f.n) || lifeArea(f));
/** Which side a row is on: 'both' for a contact who's personal and professional. */
export const rowScope = (c: Collection, r: any): 'life' | 'work' | 'both' => {
  if (r.side === 'Both' || r.share === 'Both') return 'both';
  if (r.side === 'Professional') return 'work';
  if (r.side === 'Personal') return 'life';
  // cat / area count only where they're the life area (an expense's category is a finance one)
  const area = c.f.some((f) => lifeArea(f) && r[f.n] === 'Work');
  return bizIds(r).length || r.work || r.share === 'Work' || area ? 'work' : 'life';
};
/** What a new row starts with in 💼 Work, so it lands in the view you're in: the Work life area, Related to Work, a professional contact. */
export const workDefaults = (c: Collection): Record<string, string> => Object.fromEntries(c.noScope ? [] : c.f.flatMap((f) => (
  lifeArea(f) ? [[f.n, 'Work']] : f.n === 'share' ? [['share', 'Work']] : f.n === 'side' ? [['side', 'Professional']] : []
)));
export const inScope = (c: Collection, r: any, scope: Scope) => scope === 'all' || !hasScope(c) || [scope, 'both'].includes(rowScope(c, r));

/* ---------- Themes & fonts ---------- */
// [name, light accent, light tint, light button text, dark accent, dark tint, dark button text]
export const THEMES: Record<string, string[]> = {
  black: ['Black', '#111111', '#ececec', '#ffffff', '#f2f2f2', '#2a2a2a', '#111111'],
  green: ['Green', '#2f7a5b', '#e3f1ea', '#ffffff', '#5cc49a', '#22362d', '#0f1f18'],
  blue: ['Blue', '#2b6cb0', '#e3eefa', '#ffffff', '#6aa9ee', '#1e2f45', '#0b1a2b'],
  purple: ['Purple', '#6d4bb0', '#ece6f7', '#ffffff', '#b497ee', '#2f2745', '#1a1230'],
  orange: ['Orange', '#c2620f', '#fbeadb', '#ffffff', '#f0a050', '#3d2d1a', '#2a1500'],
  red: ['Red', '#c0392b', '#f9e3e0', '#ffffff', '#ef7d70', '#3d2220', '#2a0a06'],
  teal: ['Teal', '#1f8a8a', '#dff2f2', '#ffffff', '#55c7c7', '#1d3636', '#062020'],
};
export const FONTS: Record<string, [string, string]> = {
  system: ['Roboto (default)', 'var(--font-roboto),Roboto,"Segoe UI",system-ui,sans-serif'],
  serif: ['Serif', 'Georgia,"Times New Roman",serif'],
  humanist: ['Humanist', '"Trebuchet MS","Gill Sans",sans-serif'],
  verdana: ['Verdana', 'Verdana,Geneva,sans-serif'],
  mono: ['Monospace', 'ui-monospace,Menlo,Consolas,monospace'],
};

/* ---------- Festivals (2026 moving dates + fixed yearly days) ---------- */
export const FIXED_DAYS: Record<string, string> = {
  '01-01': 'New Year’s Day', '01-26': 'Republic Day', '02-14': 'Valentine’s Day', '03-08': 'Women’s Day', '04-14': 'Ambedkar Jayanti',
  '05-01': 'Labour Day', '06-21': 'Yoga Day', '08-15': 'Independence Day', '09-05': 'Teachers’ Day', '10-02': 'Gandhi Jayanti',
  '10-31': 'National Unity Day', '11-14': 'Children’s Day', '12-25': 'Christmas', '12-31': 'New Year’s Eve',
};
export const MOVING_FESTIVALS: Record<string, string> = {
  '2026-01-13': 'Lohri', '2026-01-14': 'Makar Sankranti', '2026-01-23': 'Vasant Panchami', '2026-02-15': 'Maha Shivaratri',
  '2026-03-03': 'Holika Dahan', '2026-03-04': 'Holi', '2026-03-20': 'Eid al-Fitr', '2026-03-26': 'Ram Navami', '2026-03-31': 'Mahavir Jayanti',
  '2026-04-02': 'Hanuman Jayanti', '2026-04-03': 'Good Friday', '2026-04-05': 'Easter', '2026-04-19': 'Akshaya Tritiya', '2026-05-02': 'Buddha Purnima',
  '2026-05-27': 'Eid al-Adha', '2026-06-26': 'Muharram', '2026-07-16': 'Rath Yatra', '2026-07-29': 'Guru Purnima', '2026-08-17': 'Nag Panchami',
  '2026-08-28': 'Raksha Bandhan', '2026-09-04': 'Krishna Janmashtami', '2026-09-14': 'Ganesh Chaturthi', '2026-10-11': 'Navratri begins',
  '2026-10-20': 'Dussehra', '2026-10-29': 'Karva Chauth', '2026-11-06': 'Dhanteras', '2026-11-07': 'Kali Puja', '2026-11-08': 'Diwali',
  '2026-11-10': 'Govardhan Puja', '2026-11-11': 'Bhai Dooj', '2026-11-15': 'Chhath Puja',
};
// which moving festivals belong to the Hindu and Islamic calendars (each can be switched off in Settings)
const HINDU_FESTIVALS = new Set([
  'Lohri', 'Makar Sankranti', 'Vasant Panchami', 'Maha Shivaratri', 'Holika Dahan', 'Holi', 'Ram Navami', 'Hanuman Jayanti', 'Akshaya Tritiya',
  'Rath Yatra', 'Guru Purnima', 'Nag Panchami', 'Raksha Bandhan', 'Krishna Janmashtami', 'Ganesh Chaturthi', 'Navratri begins', 'Dussehra',
  'Karva Chauth', 'Dhanteras', 'Kali Puja', 'Diwali', 'Govardhan Puja', 'Bhai Dooj', 'Chhath Puja',
]);
const ISLAMIC_FESTIVALS = new Set(['Eid al-Fitr', 'Eid al-Adha', 'Muharram']);

/** The moving festival on a date, unless its calendar is switched off in Settings (prof.hinduCal / prof.islamicCal = 'off'). */
export const festivalOn = (d: string, prof?: any) => {
  const n = MOVING_FESTIVALS[d];
  if (!n) return undefined;
  if (prof?.hinduCal === 'off' && HINDU_FESTIVALS.has(n)) return undefined;
  if (prof?.islamicCal === 'off' && ISLAMIC_FESTIVALS.has(n)) return undefined;
  return n;
};
