/* ---------- Exporting a list: Excel (.xlsx via SheetJS, loaded on first use), CSV, or copied for pasting into Google Sheets ---------- */

import { printableCopy } from './print';

export type Sheet = { name: string; head: string[]; rows: (string | number)[][] };

const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
let xlsx: Promise<any> | null = null;
export const loadXlsx = () =>
  (xlsx ||= new Promise((res, rej) => {
    const w = window as any;
    if (w.XLSX) return res(w.XLSX);
    const s = document.createElement('script');
    s.src = XLSX_URL;
    // only this exact file runs, even if the CDN is ever tampered with
    s.integrity = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';
    s.crossOrigin = 'anonymous';
    s.onload = () => (w.XLSX ? res(w.XLSX) : rej(new Error('xlsx')));
    s.onerror = () => { xlsx = null; rej(new Error('xlsx')); };
    document.head.appendChild(s);
  }));

export const save = (blob: Blob, name: string) => {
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

/** The rows as Google Sheets pastes them: tab-separated cells, one row a line. */
export const sheetText = (s: Sheet) => [s.head, ...s.rows].map((r) => r.map((v) => String(v ?? '').replace(/[\t\n\r]+/g, ' ')).join('\t')).join('\n');
/** 📊 Copy the rows for Google Sheets (the new sheet is opened from a button after, so it's clear to paste there). */
export async function toGoogleSheets(s: Sheet) {
  await navigator.clipboard.writeText(sheetText(s));
  return true;
}

/* ---------- Exporting a whole page: what its lists hold (spreadsheets), or how it looks (PDF, PNG) ---------- */

// the lists on screen, each giving its rows as they're shown (filters, sort, ticks)
const sheets = new Set<() => Sheet>();
export const registerSheet = (get: () => Sheet) => { sheets.add(get); return () => { sheets.delete(get); }; };
/** the lists on screen now, as their rows are shown (empty ones left out) */
export const listSheets = (): Sheet[] => [...sheets].map((get) => get()).filter((s) => s.rows.length);

/** The page's spreadsheets: its lists, else any tables drawn on it (e.g. a custom page). Empty ones are left out. */
export function pageSheets(root: HTMLElement, title: string): Sheet[] {
  const fromLists = [...sheets].map((get) => get()).filter((s) => s.rows.length).map((s) => ({ ...s, name: s.name || title }));
  if (fromLists.length) return fromLists;
  return [...printableCopy(root).querySelectorAll('table')].map((t) => ({
    name: title,
    head: [...t.querySelectorAll('thead th')].map((c) => c.textContent?.trim() || ''),
    rows: [...t.querySelectorAll('tbody tr')].map((r) => [...r.children].map((c) => c.textContent?.trim() || '')),
  })).filter((s) => s.rows.length);
}

const ROWS_PER_PIECE = 50, ROWS_IN_IMAGE = 200;
const LIST_ITEMS = 'tbody > tr, .cgrid > *, .line';
/** How many rows a page copy holds in its longest run of them. */
export const rowCount = (copy: HTMLElement) => copy.querySelectorAll(LIST_ITEMS).length;
/** A long page copy as several, each small enough to draw: `size` rows at a time, headings repeated. */
export function splitForPages(copy: HTMLElement, size = ROWS_PER_PIECE): HTMLElement[] {
  const total = rowCount(copy);
  if (total <= size) return [copy];
  const out: HTMLElement[] = [];
  for (let from = 0; from < total; from += size) {
    const piece = copy.cloneNode(true) as HTMLElement;
    piece.querySelectorAll(LIST_ITEMS).forEach((r, i) => { if (i < from || i >= from + size) r.remove(); });
    out.push(piece);
  }
  return out;
}

export const titledFile = (title: string, ext: string) => `${title.replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim().replace(/\s+/g, '-') || 'export'}-${new Date().toISOString().slice(0, 10)}.${ext}`;
const saveUrl = (url: string, name: string) => { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); };

/** Draws a copy (or finished HTML) off screen, on white, whatever the app's theme, and hands back a canvas. */
async function drawn(content: HTMLElement | string, title: string, board = false, width?: number, extraClass = '') {
  const { toCanvas } = await import('html-to-image');
  const stage = document.createElement('div');
  stage.className = `xstage${extraClass ? ' ' + extraClass : ''}`;
  if (typeof content === 'string') stage.innerHTML = content;
  else {
    const h = document.createElement('h1');
    h.textContent = title;
    stage.append(h, content);
  }
  if (width) stage.style.width = `${width}px`;
  if (board) stage.style.width = 'max-content';
  document.body.append(stage);
  try {
    const imgs = [...stage.querySelectorAll('img')];
    imgs.forEach((i) => i.removeAttribute('loading'));
    await Promise.all(imgs.map((image) => board ? image.decode() : image.decode().catch(() => {})));
    const stageW = Math.max(1, stage.offsetWidth), stageH = Math.max(1, stage.offsetHeight);
    const ratio = board ? Math.min(2, 8192 / Math.max(stageW, stageH), Math.sqrt(16_000_000 / (stageW * stageH))) : 2;
    // the stage sits off screen (left: -20000px); drawn as it is, that offset is copied into the picture, which comes out blank
    return await toCanvas(stage, { pixelRatio: ratio, backgroundColor: '#ffffff', skipFonts: true, style: { position: 'static', left: '0', top: '0' }, imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' });
  } finally { stage.remove(); }
}

/** The page as a picture. Very long pages are refused: a filter, PDF or Excel suits them better. Returns an error message, or ''. */
export async function toPNG(root: HTMLElement, title: string) {
  const copy = printableCopy(root);
  if (rowCount(copy) > ROWS_IN_IMAGE) return `That's too long for one image (${rowCount(copy)} rows). Filter it, or use PDF or Excel.`;
  const c = await drawn(copy, title);
  saveUrl(c.toDataURL('image/png'), titledFile(title, 'png'));
  return '';
}

/** The page as a PDF, as many A4 pages as it takes. */
export async function toPDF(root: HTMLElement, title: string) {
  await savePDF(printableCopy(root), title);
}

/** Keeps a spatial board on one page, scaled to fit without splitting its cards. */
export async function downloadCanvasBoard(copy: HTMLElement, title: string, format: 'png' | 'pdf', assertAccount?: () => void) {
  const canvas = await drawn(copy, title, true);
  const image = canvas.toDataURL('image/png');
  if (image === 'data:,') throw new Error('Could not render the board.');
  if (format === 'png') {
    assertAccount?.();
    saveUrl(image, titledFile(title, format));
    return;
  }
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: canvas.width > canvas.height ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth(), pageHeight = pdf.internal.pageSize.getHeight();
  const scale = Math.min((pageWidth - 48) / canvas.width, (pageHeight - 48) / canvas.height);
  const width = canvas.width * scale, height = canvas.height * scale;
  pdf.addImage(image, 'PNG', (pageWidth - width) / 2, (pageHeight - height) / 2, width, height, undefined, 'FAST');
  assertAccount?.();
  pdf.save(titledFile(title, format));
}

/** A PDF table with complete columns, even when the account has only incoming or outgoing transactions. */
export async function sheetToPDF(sheet: Sheet, empty = 'No entries.') {
  const content = document.createElement('div');
  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.overflowWrap = 'anywhere';
  const heading = table.createTHead().insertRow();
  for (const label of sheet.head) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    heading.append(cell);
  }
  const body = table.createTBody();
  for (const values of sheet.rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = String(value);
  }
  if (!sheet.rows.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = sheet.head.length;
    cell.textContent = empty;
  }
  content.append(table);
  await savePDF(content, sheet.name, 18);
}

/** Finished HTML as a portrait A4 PDF (used for a single note, at its own width). */
export async function htmlToPdf(html: string, title: string, width = 794) {
  const c = await drawn(html, title, false, width, 'note-xstage');
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  addCanvasPages(pdf, c, true);
  pdf.save(titledFile(title, 'pdf'));
}

/** Slices a tall canvas into A4 pages: no row is cut in half only when the caller scales a whole piece (tables). */
function addCanvasPages(pdf: any, c: HTMLCanvasElement, first: boolean) {
  const M = 24;
  const inW = pdf.internal.pageSize.getWidth() - M * 2, inH = pdf.internal.pageSize.getHeight() - M * 2;
  const perPage = Math.floor((inH * c.width) / inW);
  for (let y = 0; y < c.height; y += perPage) {
    const h = Math.min(perPage, c.height - y), part = document.createElement('canvas');
    part.width = c.width; part.height = h;
    const g = part.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, h); g.drawImage(c, 0, -y);
    if (!first) pdf.addPage();
    first = false;
    pdf.addImage(part.toDataURL('image/jpeg', 0.85), 'JPEG', M, M, inW, (h * inW) / c.width);
  }
  return first;
}

async function savePDF(copy: HTMLElement, title: string, tableRowsPerPage?: number) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const M = 24;
  const inW = pdf.internal.pageSize.getWidth() - M * 2, inH = pdf.internal.pageSize.getHeight() - M * 2;
  let first = true;
  for (const piece of splitForPages(copy, tableRowsPerPage)) {
    const c = await drawn(piece, title);
    if (tableRowsPerPage) {
      const scale = Math.min(inW / c.width, inH / c.height);
      if (!first) pdf.addPage();
      first = false;
      pdf.addImage(c.toDataURL('image/png'), 'PNG', M, M, c.width * scale, c.height * scale, undefined, 'FAST');
    } else first = addCanvasPages(pdf, c, first);
  }
  pdf.save(titledFile(title, 'pdf'));
}
