/*
 * Importing budget items from someone else's table (a PDF report or spreadsheet): columns are found by what their headings mean, since
 * every source names them differently, and items whose names are already there, or nearly, are left out. Runs on this device.
 */
export type TextItem = { str: string; x: number; y: number };
export type Table = { head: string[]; rows: string[][] };

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Rebuilds a table from a PDF's positioned text: columns from the heading row, wrapped cells joined, repeated headings dropped, rows that cross a page rejoined. */
export function tableFromPages(pages: TextItem[][]): Table {
  let starts: number[] = [], head: string[] = [];
  const rows: string[][] = [];
  const colOf = (x: number) => { let c = 0; starts.forEach((s, i) => { if (x >= s - 3) c = i; }); return c; };
  for (const items of pages) {
    const lines = new Map<number, TextItem[]>();
    items.filter((i) => i.str.trim()).forEach((i) => { const y = Math.round(i.y); lines.set(y, [...(lines.get(y) || []), i]); });
    const ys = [...lines.keys()].sort((a, b) => b - a);
    // the heading: the first line with at least 3 cells that says Name / Item, on every page
    const hi = ys.findIndex((y) => lines.get(y)!.length >= 3 && lines.get(y)!.some((i) => /^(name|item|title|resource|product|description)\b/i.test(clean(i.str))));
    let at = hi < 0 ? 0 : hi + 1;
    if (hi >= 0) {
      const first = lines.get(ys[hi])!.slice().sort((a, b) => a.x - b.x);
      if (!starts.length) { starts = first.map((i) => i.x); head = first.map((i) => clean(i.str)); }
      // a heading's second line starts exactly under its first
      while (at < ys.length && ys[hi] - ys[at] < 16 && lines.get(ys[at])!.every((i) => starts.some((s) => Math.abs(s - i.x) < 1))) {
        if (!rows.length && head.length) lines.get(ys[at])!.forEach((i) => { const c = colOf(i.x); head[c] = clean(`${head[c]} ${i.str}`); });
        at++;
      }
    }
    if (!starts.length) continue;
    for (const y of ys.slice(at)) {
      const line = lines.get(y)!, cells = new Map<number, string>();
      line.forEach((i) => { const c = colOf(i.x); cells.set(c, clean(`${cells.get(c) || ''} ${i.str}`)); });
      if (/^page \d+$/i.test(clean(line.map((i) => i.str).join(' ')))) continue;
      // the total ends the table (its amount may wrap onto the next line too)
      if (/^(grand )?total$/i.test(cells.get(0) || '')) break;
      // a new row has its first cell and most of the others; anything else is a cell wrapping onto another line
      if ((cells.has(0) && cells.size >= Math.max(2, Math.ceil(starts.length / 2))) || !rows.length) rows.push(starts.map((_, c) => cells.get(c) || ''));
      else { const r = rows[rows.length - 1]; cells.forEach((v, c) => { r[c] = clean(`${r[c]} ${v}`); }); }
    }
  }
  return { head, rows: rows.filter((r) => r[0]) };
}

/** Spreadsheet cells with blank rows dropped. The first remaining row holds the headings. */
export function tableFromCells(cells: unknown[][]): Table {
  const [head = [], ...rows] = cells.map((row) => row.map((cell) => clean(String(cell ?? '')))).filter((row) => row.some(Boolean));
  return { head, rows };
}

/** Delimited spreadsheet text, including quoted cells with embedded line breaks. */
export function tableFromCSV(text: string, separator = ','): Table {
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === separator) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return tableFromCells(rows);
}

// what a heading means: first match wins, so the specific ones come first
const HEADINGS: [string, RegExp][] = [
  ['ideal', /\b(?:unit (?:price|cost)|(?:amount|price|cost) per (?:qty|piece|unit))\b/i], ['lim', /\b(total|amount)\b/i], ['ideal', /\b(cost|price|rate|per (qty|piece|unit))\b/i], ['qty', /\b(qty|quantity|units?)\b/i],
  ['kind', /\b(goods|service)\b/i], ['payType', /\bpayment\s*(?:type|mode|method)\b/i], ['rec', /\b(buying|recurr|frequency|repeat|billing|payment)\b/i], ['nw', /\b(priority|need|want)\b/i],
  ['stock', /\bstock\b/i], ['merch', /\b(vendor|merchant|supplier|brand|store|shop)\b/i], ['pcatg', /\bproduct categor(?:y|ies)\b/i], ['cat', /\b(category|group)\b/i],
  ['tags', /\btags?\b/i], ['notes', /\b(notes?|description|remarks?)\b/i], ['name', /\b(name|item|title|resource|product)\b/i],
];
/** Column index for each budget field, from the table's headings. */
export function mapColumns(head: string[]) {
  const out: Record<string, number> = {};
  head.forEach((h, i) => { const f = HEADINGS.find(([n, re]) => re.test(h) && !(n in out))?.[0]; if (f) out[f] = i; });
  return out;
}

const num = (s: string) => { const m = String(s || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : 0; };
const RECURS = ['One-time', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Every 5 years'];
const norm = (s: string) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function editDistance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
/** The same name, give or take spelling, spacing, case and punctuation ("Hand wash soap" ≈ "Handwash Soap"). A longer name that merely contains it isn't similar. */
export function similarName(a: string, b: string) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const n = Math.max(x.length, y.length);
  return n >= 6 && editDistance(x, y) <= Math.floor(n * 0.12);
}

export type ImportPlan = { rows: any[]; skipped: { name: string; like: string }[]; newCats: string[]; columns: string[] };
/** What a table would add: budget rows in `base`'s tab, leaving out names already there or repeated in the file. `cats`: the category list in use. */
export function planImport(t: Table, existing: { name?: string }[], cats: { name: string; subs?: string[] }[], base: Record<string, any>, firstId: number): ImportPlan {
  const col = mapColumns(t.head), at = (r: string[], f: string) => (f in col ? clean(r[col[f]] || '') : '');
  const seen: string[] = existing.map((b) => String(b.name || '')).filter(Boolean);
  const plan: ImportPlan = { rows: [], skipped: [], newCats: [], columns: Object.keys(col) };
  if (!('name' in col)) return plan;
  const catOf = (c: string) => {
    if (!c) return '';
    const top = cats.find((x) => norm(x.name) === norm(c));
    if (top) return top.name;
    for (const x of cats) { const s = (x.subs || []).find((y) => norm(y) === norm(c)); if (s) return `${x.name} › ${s}`; }
    const known = plan.newCats.find((x) => norm(x) === norm(c));
    if (known) return known;
    plan.newCats.push(c);
    return c;
  };
  t.rows.forEach((r) => {
    const name = at(r, 'name');
    if (!name) return;
    const like = seen.find((s) => similarName(s, name));
    if (like) { plan.skipped.push({ name, like }); return; }
    seen.push(name);
    const qty = num(at(r, 'qty')), price = num(at(r, 'ideal')), total = num(at(r, 'lim'));
    const rec = RECURS.find((x) => norm(x) === norm(at(r, 'rec')));
    const payRaw = at(r, 'payType');
    const payType = /\bfree\b/i.test(payRaw) ? 'Free' : /\bemi\b/i.test(payRaw) ? 'EMI' : 'Cash';
    const kind = at(r, 'kind'), pr = at(r, 'nw'), st = at(r, 'stock'), v = at(r, 'merch'), merch = v && v !== '-' ? [v] : [];
    const values = (field: string) => [...new Set(at(r, field).split(/[,;|]/).map((value) => value.trim()).filter(Boolean))];
    const pcatg = values('pcatg');
    plan.rows.push({
      id: firstId + plan.rows.length, created: new Date().toISOString(), ...base, name, cat: catOf(at(r, 'cat')),
      payType,
      rec: payType === 'Free' ? '' : (rec || 'One-time'), kind: /service/i.test(kind) ? (/goods/i.test(kind) ? 'Both' : 'Service') : 'Goods',
      nw: /good to have|want|optional/i.test(pr) ? 'Want' : 'Need', stock: /^in\b/i.test(st),
      qty: String(qty), ...(payType !== 'Free' && price ? { ideal: price } : {}), ...(payType === 'Free' ? { lim: 0 } : total || (qty * price) ? { lim: total || qty * price } : {}),
      merch, notes: at(r, 'notes'), tags: values('tags'), ...(pcatg.length ? { pcatg } : {}),
    });
  });
  return plan;
}
