/* ---------- Exporting a list: Excel (.xlsx via SheetJS, loaded on first use), CSV, or copied for pasting into Google Sheets ---------- */

export type Sheet = { name: string; head: string[]; rows: (string | number)[][] };

const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
let xlsx: Promise<any> | null = null;
const loadXlsx = () =>
  (xlsx ||= new Promise((res, rej) => {
    const w = window as any;
    if (w.XLSX) return res(w.XLSX);
    const s = document.createElement('script');
    s.src = XLSX_URL;
    s.onload = () => (w.XLSX ? res(w.XLSX) : rej(new Error('xlsx')));
    s.onerror = () => { xlsx = null; rej(new Error('xlsx')); };
    document.head.appendChild(s);
  }));

const save = (blob: Blob, name: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const fileName = (s: Sheet, ext: string) => `${s.name.replace(/[^\w -]+/g, '').trim() || 'export'} ${new Date().toISOString().slice(0, 10)}.${ext}`;

/** An Excel workbook with one sheet; numbers stay numbers so they can be summed in Excel. */
export async function toExcel(s: Sheet) {
  const X = await loadXlsx();
  const ws = X.utils.aoa_to_sheet([s.head, ...s.rows]);
  ws['!cols'] = s.head.map((h, i) => ({ wch: Math.min(40, Math.max(h.length, ...s.rows.map((r) => String(r[i] ?? '').length)) + 2) }));
  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, ws, s.name.replace(/[:\\/?*[\]]+/g, ' ').trim().slice(0, 31) || 'Sheet1'); // Excel refuses : \ / ? * [ ] in sheet names
  X.writeFile(wb, fileName(s, 'xlsx'));
}

const csvCell = (v: string | number) => { const t = String(v ?? ''); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
/** CSV with a byte-order mark so Excel reads ₹ and Indian scripts correctly. */
export function toCSV(s: Sheet) {
  const text = [s.head, ...s.rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  save(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), fileName(s, 'csv'));
}

/** Tab-separated rows on the clipboard (what Google Sheets pastes into cells), then a new blank sheet to paste into. */
export async function toGoogleSheets(s: Sheet) {
  const text = [s.head, ...s.rows].map((r) => r.map((v) => String(v ?? '').replace(/[\t\n\r]+/g, ' ')).join('\t')).join('\n');
  // copy while this page still has focus (browsers refuse it after another tab opens), then open the new sheet
  await navigator.clipboard.writeText(text);
  const w = window.open('https://sheets.new', '_blank');
  return !!w;
}
