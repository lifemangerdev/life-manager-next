/*
 * 📊 A note that's a spreadsheet: cells A1, B2… holding text, numbers or formulas (=SUM(A1:A5), =A1*B1, =IF(B2>100,"big","small")).
 * This is the part with no screen: cell names, working out every formula (in any order, with loops caught), and CSV.
 */

/** w / h: a column's width and a row's height in pixels, where they've been dragged (else the usual). */
/** fmt: a cell's look, by its name: fill, text colour, styles and alignment. */
export type CellFmt = { bg?: string; fg?: string; b?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; wrap?: boolean; align?: 'left' | 'center' | 'right' };
export type Sheet = { rows: number; cols: number; cells: Record<string, string>; w?: Record<string, number>; h?: Record<string, number>; fmt?: Record<string, CellFmt> };
export const blankSheet = (rows = 20, cols = 8): Sheet => ({ rows, cols, cells: {} });

/** 0 → A, 25 → Z, 26 → AA… */
export const colName = (i: number): string => (i < 0 ? '' : colName(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)));
export const colIndex = (s: string) => s.toUpperCase().split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export const cellName = (r: number, c: number) => `${colName(c)}${r + 1}`;
/** "B12" → row 11, column 1 */
export const parseRef = (ref: string) => {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d{1,5})$/.exec(ref.trim());
  return m ? { r: +m[2] - 1, c: colIndex(m[1]) } : null;
};

type Val = number | string | boolean | Val[];
const ERR = '#ERROR!', CYCLE = '#CYCLE!', DIV0 = '#DIV/0!';
class SheetErr extends Error {}

const num = (v: Val): number => {
  if (Array.isArray(v)) return num(v[0] ?? 0);
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const t = String(v).replace(/,/g, '').trim();
  if (t === '') return 0;
  const n = Number(t);
  if (Number.isNaN(n)) throw new SheetErr(ERR);
  return n;
};
const flat = (vs: Val[]): Val[] => vs.flatMap((v) => (Array.isArray(v) ? flat(v) : [v]));
// in a range, only numbers count for SUM / AVERAGE…: text and blanks are skipped, like a spreadsheet
const numbers = (vs: Val[]) => flat(vs).filter((v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v.replace(/,/g, ''))))).map(num);

const FUNCS: Record<string, (args: Val[]) => Val> = {
  SUM: (a) => numbers(a).reduce((x, y) => x + y, 0),
  AVERAGE: (a) => { const n = numbers(a); if (!n.length) throw new SheetErr(DIV0); return n.reduce((x, y) => x + y, 0) / n.length; },
  AVG: (a) => FUNCS.AVERAGE(a),
  MIN: (a) => { const n = numbers(a); return n.length ? Math.min(...n) : 0; },
  MAX: (a) => { const n = numbers(a); return n.length ? Math.max(...n) : 0; },
  COUNT: (a) => numbers(a).length,
  COUNTA: (a) => flat(a).filter((v) => String(v).trim() !== '').length,
  ROUND: (a) => { const p = 10 ** num(a[1] ?? 0); return Math.round(num(a[0]) * p) / p; },
  ABS: (a) => Math.abs(num(a[0])),
  IF: (a) => (truthy(a[0]) ? a[1] ?? true : a[2] ?? false),
  CONCAT: (a) => flat(a).map(String).join(''),
};
const truthy = (v: Val): boolean => (Array.isArray(v) ? truthy(v[0]) : typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : String(v).trim() !== '' && String(v).toUpperCase() !== 'FALSE');

/* ---------- reading a formula ---------- */

type Tok = { t: 'num' | 'str' | 'ref' | 'range' | 'fn' | 'op' | '(' | ')' | ','; v: string };
function tokens(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    const rest = src.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^\d+(\.\d+)?|^\.\d+/.exec(rest))) { out.push({ t: 'num', v: m[0] }); i += m[0].length; continue; }
    if (ch === '"') { const j = src.indexOf('"', i + 1); if (j < 0) throw new SheetErr(ERR); out.push({ t: 'str', v: src.slice(i + 1, j) }); i = j + 1; continue; }
    if ((m = /^\$?[A-Za-z]{1,3}\$?\d{1,5}:\$?[A-Za-z]{1,3}\$?\d{1,5}/.exec(rest))) { out.push({ t: 'range', v: m[0] }); i += m[0].length; continue; }
    if ((m = /^[A-Za-z]+(?=\s*\()/.exec(rest))) { out.push({ t: 'fn', v: m[0].toUpperCase() }); i += m[0].length; continue; }
    if ((m = /^\$?[A-Za-z]{1,3}\$?\d{1,5}/.exec(rest))) { out.push({ t: 'ref', v: m[0] }); i += m[0].length; continue; }
    if ((m = /^(<=|>=|<>|[-+*/^&=<>%])/.exec(rest))) { out.push({ t: 'op', v: m[0] }); i += m[0].length; continue; }
    if (ch === '(' || ch === ')' || ch === ',' || ch === ';') { out.push({ t: ch === ';' ? ',' : (ch as any), v: ch }); i++; continue; }
    if ((m = /^(TRUE|FALSE)\b/i.exec(rest))) { out.push({ t: 'num', v: m[0].toUpperCase() === 'TRUE' ? '1' : '0' }); i += m[0].length; continue; }
    throw new SheetErr(ERR);
  }
  return out;
}

/** Every cell's value, formulas worked out; a formula that can't be is "#ERROR!", one that refers back to itself "#CYCLE!". */
export function evaluate(sheet: Sheet): Record<string, string | number> {
  const cells = sheet.cells || {};
  const done: Record<string, string | number> = {};
  const busy = new Set<string>();
  const valueOf = (name: string): Val => {
    const key = name.replace(/\$/g, '').toUpperCase();
    if (key in done) { const v = done[key]; if (typeof v === 'string' && v.startsWith('#')) throw new SheetErr(v); return v; }
    const raw = cells[key];
    if (raw == null || raw === '') return '';
    if (!raw.startsWith('=')) { const n = Number(raw.replace(/,/g, '')); return raw.trim() !== '' && !Number.isNaN(n) ? n : raw; }
    if (busy.has(key)) throw new SheetErr(CYCLE);
    busy.add(key);
    try {
      const v = run(raw.slice(1));
      done[key] = typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : Array.isArray(v) ? (flat(v)[0] as any) ?? '' : v;
      return done[key];
    } catch (e) {
      done[key] = e instanceof SheetErr ? e.message : ERR;
      throw e instanceof SheetErr ? e : new SheetErr(ERR);
    } finally { busy.delete(key); }
  };
  const range = (r: string): Val[] => {
    const [a, b] = r.split(':').map(parseRef);
    if (!a || !b) throw new SheetErr(ERR);
    const out: Val[] = [];
    for (let rr = Math.min(a.r, b.r); rr <= Math.max(a.r, b.r); rr++) for (let cc = Math.min(a.c, b.c); cc <= Math.max(a.c, b.c); cc++) out.push(valueOf(cellName(rr, cc)));
    return out;
  };
  const run = (src: string): Val => {
    const ts = tokens(src);
    let p = 0;
    const peek = () => ts[p], take = () => ts[p++];
    const expect = (t: Tok['t']) => { if (ts[p]?.t !== t) throw new SheetErr(ERR); p++; };
    // comparison < concatenation < + - < * / < ^ < unary
    const compare = (): Val => {
      let l = concat();
      while (peek()?.t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v)) {
        const op = take().v, r = concat();
        const [x, y] = typeof l === 'string' || typeof r === 'string' ? [String(l).toLowerCase(), String(r).toLowerCase()] : [num(l), num(r)];
        l = op === '=' ? x === y : op === '<>' ? x !== y : op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y;
      }
      return l;
    };
    const concat = (): Val => { let l = add(); while (peek()?.t === 'op' && peek().v === '&') { take(); l = String(l) + String(add()); } return l; };
    const add = (): Val => { let l = mul(); while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) { const op = take().v; const r = mul(); l = op === '+' ? num(l) + num(r) : num(l) - num(r); } return l; };
    const mul = (): Val => {
      let l = pow();
      while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
        const op = take().v, r = pow();
        if (op === '/' && num(r) === 0) throw new SheetErr(DIV0);
        l = op === '*' ? num(l) * num(r) : num(l) / num(r);
      }
      return l;
    };
    const pow = (): Val => { let l = unary(); while (peek()?.t === 'op' && peek().v === '^') { take(); l = num(l) ** num(unary()); } return l; };
    const unary = (): Val => {
      if (peek()?.t === 'op' && (peek().v === '-' || peek().v === '+')) { const op = take().v; const v = unary(); return op === '-' ? -num(v) : num(v); }
      const v = atom();
      if (peek()?.t === 'op' && peek().v === '%') { take(); return num(v) / 100; }
      return v;
    };
    const atom = (): Val => {
      const tk = take();
      if (!tk) throw new SheetErr(ERR);
      if (tk.t === 'num') return Number(tk.v);
      if (tk.t === 'str') return tk.v;
      if (tk.t === 'ref') return valueOf(tk.v);
      if (tk.t === 'range') return range(tk.v);
      if (tk.t === '(') { const v = compare(); expect(')'); return v; }
      if (tk.t === 'fn') {
        const f = FUNCS[tk.v];
        if (!f) throw new SheetErr('#NAME?');
        expect('(');
        const args: Val[] = [];
        if (peek()?.t !== ')') { args.push(compare()); while (peek()?.t === ',') { take(); args.push(compare()); } }
        expect(')');
        return f(args);
      }
      throw new SheetErr(ERR);
    };
    const v = compare();
    if (p < ts.length) throw new SheetErr(ERR);
    return v;
  };
  for (const key of Object.keys(cells)) { try { valueOf(key); } catch { /* recorded in done */ } }
  // plain cells too, so every filled cell has a value
  for (const [key, raw] of Object.entries(cells)) if (!(key in done) && raw !== '' && !raw.startsWith('=')) done[key] = valueOf(key) as any;
  return done;
}

/** How a value is shown: numbers with up to 2 decimals and Indian grouping, text as it is. */
export const showValue = (v: string | number | undefined) => (typeof v === 'number' ? (Number.isFinite(v) ? v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '#NUM!') : v ?? '');

/** The sheet as CSV, with values (not formulas). */
export function toCSV(sheet: Sheet): string {
  const vals = evaluate(sheet);
  const cell = (v: any) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const out: string[] = [];
  for (let r = 0; r < sheet.rows; r++) out.push(Array.from({ length: sheet.cols }, (_, c) => cell(vals[cellName(r, c)] ?? '')).join(','));
  while (out.length && /^,*$/.test(out[out.length - 1])) out.pop();
  return out.join('\r\n');
}

export function copyRange(sheet: Sheet, top: number, left: number, bottom: number, right: number): string {
  return Array.from({ length: bottom - top + 1 }, (_, r) =>
    Array.from({ length: right - left + 1 }, (_, c) => {
      const value = sheet.cells[cellName(top + r, left + c)] ?? '';
      return /["\t\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
    }).join('\t')
  ).join('\n') + '\n';
}

/** Tab-separated clipboard text, including quoted cells with tabs or line breaks. */
export function pasteInto(sheet: Sheet, at: { r: number; c: number }, text: string): Sheet {
  const lines: string[][] = [[]];
  const cell = /"((?:[^"]|"")*)"(?=[\t\r\n]|$)|[^\t\r\n]*/y;
  let atChar = 0;
  while (atChar <= text.length) {
    cell.lastIndex = atChar;
    const match = cell.exec(text)!;
    lines[lines.length - 1].push(match[1] === undefined ? match[0] : match[1].replace(/""/g, '"'));
    atChar = cell.lastIndex;
    if (atChar === text.length) break;
    const separator = text[atChar++];
    if (separator === '\t') continue;
    if (separator === '\r' && text[atChar] === '\n') atChar++;
    if (atChar === text.length) break;
    lines.push([]);
  }
  const cells = { ...sheet.cells };
  lines.forEach((row, i) => row.forEach((v, j) => { const k = cellName(at.r + i, at.c + j); if (v === '') delete cells[k]; else cells[k] = v; }));
  return { ...sheet, rows: Math.max(sheet.rows, at.r + lines.length), cols: Math.max(sheet.cols, at.c + Math.max(...lines.map((l) => l.length))), cells };
}

/* ---------- inserting and deleting rows and columns (formulas follow, like a spreadsheet) ---------- */

const REF_RE = /(\$?)([A-Za-z]{1,3})(\$?)(\d{1,5})(?![\w(])/g;
/** Every reference in a formula moved by `shift` (which returns the new row/column, or null for one that was deleted). */
const moveRefs = (formula: string, shift: (r: number, c: number) => { r: number; c: number } | null) => {
  // strings ("…") are left alone
  return formula.split(/("[^"]*")/).map((part, i) => (i % 2 ? part : part.replace(REF_RE, (all, d1, col, d2, row) => {
    const at = shift(+row - 1, colIndex(col));
    return at ? `${d1}${colName(at.c)}${d2}${at.r + 1}` : '#REF!';
  }))).join('');
};
/** Cells (and their looks, sizes) moved by `shift`, formulas updated to match. */
function reshape(sheet: Sheet, shift: (r: number, c: number) => { r: number; c: number } | null, dims: { rows: number; cols: number }, axis: 'r' | 'c', sizeShift: (i: number) => number | null): Sheet {
  const cells: Record<string, string> = {}, fmt: Record<string, CellFmt> = {};
  for (const [k, v] of Object.entries(sheet.cells || {})) {
    const p = parseRef(k); if (!p) continue;
    const to = shift(p.r, p.c); if (!to) continue;
    cells[cellName(to.r, to.c)] = v.startsWith('=') ? '=' + moveRefs(v.slice(1), shift) : v;
  }
  for (const [k, v] of Object.entries(sheet.fmt || {})) { const p = parseRef(k); const to = p && shift(p.r, p.c); if (to) fmt[cellName(to.r, to.c)] = v; }
  const sizes = (m?: Record<string, number>) => { const out: Record<string, number> = {}; for (const [i, v] of Object.entries(m || {})) { const j = sizeShift(+i); if (j !== null) out[j] = v; } return out; };
  return { ...sheet, ...dims, cells, fmt, ...(axis === 'r' ? { h: sizes(sheet.h) } : { w: sizes(sheet.w) }) };
}
/** Rows inserted before row `at` (0-based). */
export const insertRows = (s: Sheet, at: number, n = 1) => reshape(s, (r, c) => ({ r: r >= at ? r + n : r, c }), { rows: s.rows + n, cols: s.cols }, 'r', (i) => (i >= at ? i + n : i));
/** Row `at` (0-based) deleted. */
export const deleteRow = (s: Sheet, at: number) => reshape(s, (r, c) => (r === at ? null : { r: r > at ? r - 1 : r, c }), { rows: Math.max(1, s.rows - 1), cols: s.cols }, 'r', (i) => (i === at ? null : i > at ? i - 1 : i));
/** Columns inserted before column `at` (0-based). */
export const insertCols = (s: Sheet, at: number, n = 1) => reshape(s, (r, c) => ({ r, c: c >= at ? c + n : c }), { rows: s.rows, cols: s.cols + n }, 'c', (i) => (i >= at ? i + n : i));
/** Column `at` (0-based) deleted. */
export const deleteCol = (s: Sheet, at: number) => reshape(s, (r, c) => (c === at ? null : { r, c: c > at ? c - 1 : c }), { rows: s.rows, cols: Math.max(1, s.cols - 1) }, 'c', (i) => (i === at ? null : i > at ? i - 1 : i));
/** A row's or column's cells emptied (sizes and the sheet's shape kept). */
export const clearLine = (s: Sheet, axis: 'r' | 'c', at: number): Sheet => {
  const keep = (k: string) => { const p = parseRef(k); return !p || (axis === 'r' ? p.r !== at : p.c !== at); };
  return { ...s, cells: Object.fromEntries(Object.entries(s.cells).filter(([k]) => keep(k))), fmt: Object.fromEntries(Object.entries(s.fmt || {}).filter(([k]) => keep(k))) };
};
