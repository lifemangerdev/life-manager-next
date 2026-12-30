'use client';
import { useEffect } from 'react';

/** ↔ ↕ Every table view: drag a header cell's right edge to size its column, or a row's bottom edge to size its row.
 *  Double-click an edge (or use ↺ Reset sizes) to go back to automatic sizing. Sizes are remembered per table. */

const EDGE = 8, MIN_W = 44, MAX_W = 900, MIN_H = 28, MAX_H = 400;
const STORE_KEY = 'lifemgr-table-sizes';
type Sizes = { w: Record<number, number>; h: Record<number, number> };
type Saved = Record<string, Sizes>;

const load = (): Saved => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch { return {}; } };
const save = (all: Saved) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch {} };
export const resetTableSizes = (key: string) => {
  const all = load();
  delete all[key];
  save(all);
  for (const t of Array.from(document.querySelectorAll('table'))) {
    if (tableKey(t) === key) { applySizes(t, { w: {}, h: {} }); delete t.dataset.tblSized; delete t.dataset.tblSig; }
  }
};

export const tableKey = (t: HTMLTableElement): string => {
  if (t.dataset.resizeKey) return t.dataset.resizeKey;
  if (t.dataset.tblKey) return t.dataset.tblKey;
  const label = t.getAttribute('aria-label') || t.className || t.closest('[data-k]')?.getAttribute('data-k') || 'table';
  const same = [...document.querySelectorAll('table')].filter((x) => (x.getAttribute('aria-label') || x.className) === label);
  const key = `${location.pathname}|${label}|${Math.max(0, same.indexOf(t))}`;
  t.dataset.tblKey = key;
  return key;
};

const setW = (cell: HTMLTableCellElement, px: number) => {
  cell.style.width = `${px}px`;
  cell.style.minWidth = `${px}px`;
  cell.style.maxWidth = `${px}px`;
  cell.dataset.tblW = '1';
};
const clearW = (cell: HTMLTableCellElement) => {
  if (!cell.dataset.tblW) return;
  cell.style.removeProperty('width');
  cell.style.removeProperty('min-width');
  cell.style.removeProperty('max-width');
  delete cell.dataset.tblW;
};
const fixedCol = (cell: HTMLTableCellElement) => cell.classList.contains('selcol') || cell.classList.contains('donecol');

const applySizes = (t: HTMLTableElement, s: Sizes) => {
  for (const row of Array.from(t.rows)) {
    for (const cell of Array.from(row.cells) as HTMLTableCellElement[]) {
      if (fixedCol(cell)) continue;
      const parts = Array.from({ length: cell.colSpan }, (_, j) => s.w[cell.cellIndex + j]);
      if (parts.every((p) => p != null)) setW(cell, parts.reduce((a, b) => a + (b || 0), 0));
      else clearW(cell);
    }
  }
  Array.from(t.rows).forEach((row, ri) => {
    const h = s.h[ri];
    if (h) {
      row.style.height = `${h}px`;
      row.dataset.tblH = '1';
      for (const cell of Array.from(row.cells) as HTMLTableCellElement[]) {
        cell.style.height = `${h}px`;
        cell.style.overflow = 'hidden';
        cell.dataset.tblH = '1';
      }
    } else if (row.dataset.tblH) {
      row.style.removeProperty('height');
      delete row.dataset.tblH;
      for (const cell of Array.from(row.cells) as HTMLTableCellElement[]) {
        cell.style.removeProperty('height');
        cell.style.removeProperty('overflow');
        delete cell.dataset.tblH;
      }
    }
  });
};

const applySaved = (t: HTMLTableElement) => {
  if (t.closest('[data-no-resize]')) return;
  const key = tableKey(t);
  const sig = `${key}|${t.rows.length}|${t.tHead?.rows[0]?.cells.length || 0}`;
  if (t.dataset.tblSig === sig) return;
  t.dataset.tblSig = sig;
  t.dataset.tblSized = '1';
  applySizes(t, load()[key] || { w: {}, h: {} });
};

type Hit = { kind: 'col' | 'row'; table: HTMLTableElement; cell: HTMLTableCellElement; index: number };
const hitTest = (e: PointerEvent): Hit | null => {
  const target = e.target as HTMLElement | null;
  // never steal a drag from a control inside a cell
  if (target?.closest?.('button, input, select, textarea, a, label, [contenteditable], .fclear, .x')) return null;
  const cell = target?.closest?.('th, td') as HTMLTableCellElement | null;
  const table = cell?.closest('table');
  if (!table || table.closest('[data-no-resize]') || !cell || fixedCol(cell)) return null;
  const r = cell.getBoundingClientRect();
  const isHead = !!cell.closest('thead') || (!table.tHead && cell.parentElement === table.rows[0]);
  // right edge of any header or cell: resize that column
  if (cell.colSpan === 1 && e.clientX >= r.left && r.right - e.clientX <= EDGE) {
    return { kind: 'col', table, cell, index: cell.cellIndex };
  }
  // bottom edge of any header or body row: resize that row
  if ((isHead || cell.closest('tbody')) && e.clientY >= r.top && r.bottom - e.clientY <= EDGE) {
    const row = cell.parentElement as HTMLTableRowElement;
    const index = Array.from(table.rows).indexOf(row);
    return { kind: 'row', table, cell, index };
  }
  return null;
};

export default function TableResize() {
  useEffect(() => {
    const allTables = () => Array.from(document.querySelectorAll('table'));
    allTables().forEach(applySaved);
    // new table views (route changes, view switches, added rows) pick up their saved sizes too
    const observer = new MutationObserver(() => allTables().forEach(applySaved));
    observer.observe(document.body, { childList: true, subtree: true });

    let hovered: HTMLTableCellElement | null = null;
    const hover = (e: PointerEvent) => {
      if (document.body.classList.contains('tbl-sizing')) return;
      const hit = hitTest(e);
      if (hovered && hovered !== hit?.cell) hovered.classList.remove('tbl-h-col', 'tbl-h-row');
      hovered = hit?.cell || null;
      if (hit) hovered!.classList.add(hit.kind === 'col' ? 'tbl-h-col' : 'tbl-h-row');
    };
    const clearHover = () => { if (hovered) hovered.classList.remove('tbl-h-col', 'tbl-h-row'); hovered = null; };

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const hit = hitTest(e);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      clearHover();
      const key = tableKey(hit.table);
      const sizes: Sizes = load()[key] || { w: {}, h: {} };
      applySizes(hit.table, sizes);
      const startX = e.clientX, startY = e.clientY;
      const rect = hit.cell.getBoundingClientRect();
      const initial = hit.kind === 'col' ? (sizes.w?.[hit.index] ?? rect.width) : (sizes.h?.[hit.index] ?? rect.height);
      document.body.classList.add('tbl-sizing');
      const move = (ev: PointerEvent) => {
        if (hit.kind === 'col') {
          const w = Math.max(MIN_W, Math.min(MAX_W, Math.round(initial + ev.clientX - startX)));
          sizes.w = { ...sizes.w, [hit.index]: w };
        } else {
          const h = Math.max(MIN_H, Math.min(MAX_H, Math.round(initial + ev.clientY - startY)));
          sizes.h = { ...sizes.h, [hit.index]: h };
        }
        applySizes(hit.table, sizes);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        document.body.classList.remove('tbl-sizing');
        const all = load(); all[key] = sizes; save(all);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    };
    const dbl = (e: MouseEvent) => {
      const hit = hitTest(e as unknown as PointerEvent);
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      const key = tableKey(hit.table);
      const all = load(), sizes: Sizes = all[key] || { w: {}, h: {} };
      if (hit.kind === 'col') { const w = { ...sizes.w }; delete w[hit.index]; sizes.w = w; }
      else { const h = { ...sizes.h }; delete h[hit.index]; sizes.h = h; }
      all[key] = sizes; save(all);
      applySizes(hit.table, sizes);
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointermove', hover, true);
    document.addEventListener('pointerleave', clearHover);
    document.addEventListener('dblclick', dbl, true);
    return () => {
      observer.disconnect();
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointermove', hover, true);
      document.removeEventListener('pointerleave', clearHover);
      document.removeEventListener('dblclick', dbl, true);
      clearHover();
    };
  }, []);
  return null;
}
