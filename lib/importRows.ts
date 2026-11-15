/*
 * 📥 Rows from a spreadsheet (Excel, CSV, Google Sheets) into a list: each column matched to a field by its heading,
 * values turned into what the field holds, picks (sector, road, organization…) found by name or added.
 */
import { C, type Field } from './config';

/** A heading or label reduced to its words: "🏘️ In sector / locality (optional)" → "in sector locality". */
export const keyOf = (s: any) => String(s ?? '').toLowerCase().replace(/\(optional\)|\*/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A list's name field: its Name / Title (not always the first field, e.g. a vendor starts with Related to). */
export const nameFieldOf = (k: string) => (C[k].f.find((f) => f.n === 'name' || f.n === 'title') || C[k].f[0]).n;

/** Which field a column heading means ('' for none): its label or name, or a label that starts the heading. */
export function matchField(k: string, head: string): string {
  const h = keyOf(head);
  if (!h) return '';
  // a photo / logo column too: its cells are image links
  const fs = C[k].f.filter((f) => (f.t !== 'file' || f.img) && !f.derive);
  const exact = fs.find((f) => keyOf(f.l) === h || keyOf(f.n) === h);
  if (exact) return exact.n;
  // 🖼️ a picture column (Photo, Image, Logo, Cover, Notion's "Files & media") is the list's photo / logo
  if (/\b(photo|image|img|logo|cover|picture|pic|files media|files)\b/.test(h)) { const img = fs.find((f) => f.t === 'file' && f.img); if (img) return img.n; }
  const part = fs.find((f) => keyOf(f.l).length > 2 && (h.startsWith(keyOf(f.l)) || keyOf(f.l).startsWith(h)));
  return part ? part.n : '';
}

/** A spreadsheet's rows (first one the headings) from pasted cells: tabs (Google Sheets / Excel) or commas. */
export function rowsFromPaste(text: string): string[][] {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const tab = lines.some((l) => l.includes('\t'));
  return lines.map((l) => (tab ? l.split('\t') : splitCsv(l)).map((c) => c.trim()));
}
function splitCsv(line: string) {
  const out: string[] = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** A Google Sheets link → the link that gives it as CSV (works when the sheet is shared as "anyone with the link"). */
export function sheetCsvUrl(url: string) {
  const m = url.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/);
  if (!m) return null;
  const gid = url.match(/[#&?]gid=(\d+)/)?.[1];
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
}

const pad = (n: number) => String(n).padStart(2, '0');
const isoDate = (v: any) => {
  if (v instanceof Date && !Number.isNaN(+v)) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  const s = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); // 31/12/2026 (day first, as in India)
  return m ? `${m[3]}-${pad(+m[2])}-${pad(+m[1])}` : s;
};
const parts = (v: any) => String(v ?? '').split(/[;,|\n]/).map((x) => x.trim()).filter(Boolean);

/**
 * The rows to add: each sheet row as a record of `k` (fields from `map`: column → field), skipping blank names and
 * names already there (or twice in the sheet) in the same `uniqueIn` scope. `pick(list, text)` finds or adds a linked row
 * and gives its id. Returns the new rows and how many were skipped.
 */
export function buildRows(k: string, rows: any[][], map: string[], existing: any[], pick: (ref: string, text: string, f: Field) => string | null) {
  const c = C[k], nameF = nameFieldOf(k), fields = new Map(c.f.map((f) => [f.n, f]));
  const key = (r: any) => `${keyOf(r[nameF])}|${c.uniqueIn ? keyOf(r[c.uniqueIn]) : ''}`;
  const seen = new Set(existing.map(key));
  const out: any[] = []; let skipped = 0;
  // rows whose name is already there: given back too, so what's new about them can be filled in
  const again: any[] = [];
  rows.forEach((cells) => {
    const r: any = {};
    map.forEach((n, i) => {
      const f = fields.get(n), v = cells[i];
      if (!f || v === undefined || v === null || String(v).trim() === '') return;
      const t = f.t || 'text';
      if (t === 'ref') {
        const ids = (f.many ? parts(v) : [String(v).trim()]).map((x) => pick(f.ref!, x, f)).filter(Boolean) as string[];
        if (ids.length) r[n] = f.many ? ids : ids[0];
      } else if (t === 'multi' || t === 'chips' || t === 'tags') r[n] = parts(v).map((x) => (t === 'tags' ? x.replace(/^#+/, '') : x));
      else if (t === 'checkbox') r[n] = /^(y|yes|true|1|✓|✔|on)$/i.test(String(v).trim());
      else if (t === 'number') { const x = parseFloat(String(v).replace(/[₹,\s]/g, '')); if (!Number.isNaN(x)) r[n] = x; }
      else if (t === 'date') r[n] = isoDate(v);
      else if (t === 'select') { const opts = (f.o || []) as string[]; r[n] = opts.find((o) => keyOf(o) === keyOf(v)) || String(v).trim(); }
      // 🖼️ a photo / logo: an image link, fetched into the app when it's added (see PlacesImport)
      else if (t === 'file') { const u = String(v).trim(); if (/^https?:\/\/\S+$/i.test(u)) r[n] = { __link: u }; }
      else r[n] = String(v).trim();
    });
    if (!String(r[nameF] ?? '').trim()) { skipped++; return; }
    if (c.uniqueIn && fields.get(c.uniqueIn)?.t === 'ref' && r[c.uniqueIn] === undefined) r[c.uniqueIn] = '';
    if (seen.has(key(r))) { skipped++; again.push(r); return; }
    seen.add(key(r));
    out.push(r);
  });
  return { rows: out, skipped, again };
}
