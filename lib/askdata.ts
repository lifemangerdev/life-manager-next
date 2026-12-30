/*
 * ✨ Ask Claude's view of your data. Your data can be far bigger than one request (e.g. 60,000 words), so Claude gets a
 * short overview of every list and looks up what a question needs with these tools: search a list, total / count a list
 * by a field, or read a settings section. Secrets (passwords, card / ID numbers) and files (photos) are never included.
 */

// never shown: secrets and ID numbers, and big binary fields (photos, files)
import { isSealed } from './vault';

export const SECRET = new Set(['pw', 'cvv', 'card', 'acc', 'no', 'pin', 'gmapsKey', 'geminiKey', 'password', 'otp', 'vault', 'pass', 'secret', 'token', 'workShare']);
export const BINARY = new Set(['photo', 'logo', 'att', 'cert', 'data', 'th', 'cover', 'img', 'pics', 'p']);
const SKIP_SECTIONS = new Set(['vault', 'bak', 'ttRun', 'alexa']);
const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
// encrypted values (when encryption is on) stay out too
const sealed = (x: any) => isSealed(x);

export const clean = (v: any): any => {
  if (Array.isArray(v)) return v.map(clean);
  if (!v || typeof v !== 'object') return v;
  const out: Record<string, any> = {};
  for (const [k, x] of Object.entries(v)) {
    if (SECRET.has(k) || BINARY.has(k) || x === '' || x == null || sealed(x) || (Array.isArray(x) && !x.length)) continue;
    if (typeof x === 'string' && x.startsWith('data:')) continue;
    out[k === 'html' ? 'text' : k] = k === 'html' && typeof x === 'string' ? plain(x) : clean(x);
  }
  return out;
};

// what each list is, so Claude knows where to look
const LABELS: Record<string, string> = {
  todo: 'Tasks (to-dos)', hab: 'Habits (log: date → done)', sch: 'Current schedule (daily activities)', dream: 'Sleep dream log (dreams, by the morning woken up)', hday: 'Daily health from Health Connect / Google Fit (dist km, acal / tcal kcal, floors, exMin, hrAvg / hrMin / hrMax / hrRest bpm, spo2 %, bp, fat %, resp, water ml, vo2)', stay: 'Location history: where I stayed 5+ min (from / to = ms timestamps, lat / lon, date)', prob: 'Problems (status: 🔴 Active or ✅ Solved; area = life area; fromHab = the habit to stop it came from)', schi: 'Ideal schedule (early morning)', scho: 'Ideal schedule (night owl)', scht: 'Temporary schedule', ev: 'Calendar events', tt: 'Time tracker entries',
  goal: 'Goals', jr: 'Journal entries', note: 'Notes', word: 'Words / vocabulary', wsub: 'Word subjects', edu: 'Education', sk: 'Skills', plc: 'Places', ctag: 'Custom tags (your own tags, used in Tags fields)', hotel: 'Hotels (stars, price a night, sector / locality, road)', banq: 'Banquet halls / resorts (type, guests it holds, price, sector / locality, road)', pg: 'Co-living spaces / PGs (type, for whom, rent, meals, sector / locality)', metro: 'Metro stations (lines, interchange, sector / locality, road)', room: 'Rooms of your places (type, which place it is in, floor, size)', mall: 'Malls (opening hours, shops inside, parking, sector / locality, road)', school: 'Schools (type, board, classes, fees, sector / locality)', soc: 'Residentials: housing societies, townships, homes (type, who it\'s for, sector / locality, road)', road: 'Roads (each with the sectors / localities it passes through)', sect: 'Sectors / localities (name, city)', bldg: 'Office buildings (name, sect = ids of its sectors)', sw: 'Software / apps',
  idea: 'Ideas', feat: 'Features of products / businesses (status Idea → Released)', bag: 'Bags / storage', qt: 'Quotes', ven: 'Vendors', bk: 'Books', video: 'Videos', crs: 'Courses', mus: 'Music', mv: 'Movies', wser: 'Web series', dcm: 'Documentaries', pod: 'Podcasts', blog: 'Blogs',
  con: 'Contacts', nm: 'People not met yet', exp: 'Expenses (amt = amount, date, cat = category)', inc: 'Money in / income', rfd: 'Refunds', xfer: 'Transfers between your own bank accounts and cash in hand (from / to = bank id or "cash")', bank: 'Bank accounts', bud: 'Budget items',
  sav: 'Savings goals', debt: 'Debts / loans', inv: 'Investments', wk: 'Jobs', frl: 'Freelance clients', biz: 'Businesses', wp: 'Workout plan', muscle: 'Muscles', exer: 'Physical exercises',
  yoga: 'Yoga poses', meal: 'Meals eaten', water: 'Water drunk (ml; goal: waterGoal setting, default 3000 ml a day)', dish: 'Dishes', cdoc: 'Documents', wt: 'Weight log', ht: 'Height log', prof: 'Profile & settings', me: 'About me', fcat: 'Expense categories', prodcat: 'Product categories (pcatg on budget items and expenses)',
  urge: 'Urges logged (what = the urge, outcome = Resisted / Delayed / Gave in, strength 1–5)', mood: 'Mood log (mood, feel = feelings)', bcat: 'Business categories', pcat: 'Life areas', shop: 'Shopping list', med: 'Medicines', chk: 'Health checkups',
};

/** A list's name, e.g. exp → "Expenses (amt = amount…)" shortened to "Expenses". */
export const sectionLabel = (k: string) => (LABELS[k] ? LABELS[k].replace(/\s*\(.*$/, '').replace(/\s+—.*$/, '') : k);

export type Sections = Record<string, any>;

/** The sections worth showing, cleaned. */
export function sectionsFrom(rows: { key: string; value: any }[]): Sections {
  const out: Sections = {};
  for (const r of rows) {
    if (SKIP_SECTIONS.has(r.key) || r.key.startsWith('_')) continue;
    const c = clean(r.value);
    if (c == null || (Array.isArray(c) && !c.length) || (typeof c === 'object' && !Object.keys(c).length)) continue;
    out[r.key] = c;
  }
  return out;
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '…' : s);

/** One line per section: what it is, how many rows, its fields and a sample row. */
export function overview(S: Sections): string {
  return Object.keys(S).sort().map((k) => {
    const v = S[k], label = LABELS[k] ? ` — ${LABELS[k]}` : '';
    if (!Array.isArray(v)) return `${k}${label}: settings ${cut(JSON.stringify(v), 300)}`;
    const fields = [...new Set(v.slice(0, 80).flatMap((r: any) => (r && typeof r === 'object' ? Object.keys(r) : [])))].slice(0, 40);
    return `${k}${label}: ${v.length} rows; fields: ${fields.join(', ')}; e.g. ${cut(JSON.stringify(v[0]), 260)}`;
  }).join('\n');
}

const MAX_OUT = 60_000;
const words = (q: any) => String(q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
const matches = (r: any, q: string[]) => { if (!q.length) return true; const t = JSON.stringify(r).toLowerCase(); return q.every((w) => t.includes(w)); };
const pick = (r: any, fields?: string[]) => (fields?.length && r && typeof r === 'object' ? Object.fromEntries(fields.filter((f) => r[f] !== undefined).map((f) => [f, r[f]])) : r);
const inRange = (r: any, from?: string, to?: string, field = 'date') => { const d = String(r?.[field] ?? ''); return (!from || d >= from) && (!to || (d && d <= to)); };

/** 🔎 Rows of a list: every word of `query` must appear in a row; dates within from–to (YYYY-MM-DD); only `fields` if given. */
export function searchRows(S: Sections, a: { section: string; query?: string; fields?: string[]; from?: string; to?: string; date_field?: string; offset?: number; limit?: number }) {
  const v = S[a.section];
  if (v === undefined) return { error: `No section "${a.section}". Sections: ${Object.keys(S).join(', ')}` };
  if (!Array.isArray(v)) {
    const settings = pick(v, a.fields);
    if (JSON.stringify(settings).length > MAX_OUT) return { error: 'Settings are too large. Request specific fields with fields.' };
    return { section: a.section, settings };
  }
  const q = words(a.query);
  const hit = v.filter((r) => matches(r, q) && inRange(r, a.from, a.to, a.date_field));
  const offset = Math.max(0, a.offset || 0), limit = Math.min(500, Math.max(1, a.limit || 100));
  let rows = hit.slice(offset, offset + limit).map((r) => pick(r, a.fields));
  while (rows.length > 1 && JSON.stringify(rows).length > MAX_OUT) rows = rows.slice(0, Math.floor(rows.length / 2));
  return { section: a.section, total_rows: v.length, matched: hit.length, offset, returned: rows.length, ...(offset + rows.length < hit.length ? { more: `ask again with offset ${offset + rows.length}` } : {}), rows };
}

/** 📊 Count (and sum a number field) over a list, optionally grouped by a field (e.g. expenses by category). */
export function aggregate(S: Sections, a: { section: string; query?: string; group_by?: string; sum_field?: string; from?: string; to?: string; date_field?: string }) {
  const v = S[a.section];
  if (!Array.isArray(v)) return { error: `"${a.section}" isn't a list.` };
  const q = words(a.query);
  const hit = v.filter((r) => matches(r, q) && inRange(r, a.from, a.to, a.date_field));
  const num = (r: any) => +String(r?.[a.sum_field || ''] ?? '').replace(/[^0-9.\-]/g, '') || 0;
  const total = { count: hit.length, ...(a.sum_field ? { sum: Math.round(hit.reduce((s, r) => s + num(r), 0) * 100) / 100 } : {}) };
  if (!a.group_by) return { section: a.section, ...total };
  const g = new Map<string, { count: number; sum: number }>();
  hit.forEach((r) => {
    const keys = ([] as any[]).concat(r?.[a.group_by!] ?? '(none)').map((x) => String(x || '(none)'));
    keys.forEach((k) => { const e = g.get(k) || { count: 0, sum: 0 }; e.count++; e.sum += num(r); g.set(k, e); });
  });
  const groups = [...g.entries()].map(([key, e]) => ({ [a.group_by!]: key, count: e.count, ...(a.sum_field ? { sum: Math.round(e.sum * 100) / 100 } : {}) }))
    .sort((x: any, y: any) => (a.sum_field ? y.sum - x.sum : y.count - x.count)).slice(0, 300);
  return { section: a.section, ...total, groups };
}
