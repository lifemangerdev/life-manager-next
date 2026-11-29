'use client';
import React, { ClipboardEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { blankSheet, cellName, clearLine, colName, deleteCol, deleteRow, evaluate, insertCols, insertRows, pasteInto, type CellFmt, Sheet, showValue, toCSV } from '@/lib/sheet';
import { downloadText } from '@/lib/contacts-io';

const textToggles = [
  { key: 'b', label: 'Bold', sample: <b>B</b> },
  { key: 'italic', label: 'Italic', sample: <i>I</i> },
  { key: 'underline', label: 'Underline', sample: <u>U</u> },
  { key: 'strike', label: 'Strikethrough', sample: <s>S</s> },
] as const;

function cellTextStyle(fmt?: CellFmt): React.CSSProperties | undefined {
  if (!fmt) return;
  return {
    color: fmt.fg,
    fontWeight: fmt.b ? 700 : undefined,
    fontStyle: fmt.italic ? 'italic' : undefined,
    textDecorationLine: [fmt.underline && 'underline', fmt.strike && 'line-through'].filter(Boolean).join(' ') || undefined,
  };
}

/**
 * 📊 A spreadsheet in a note: type in cells (numbers, text or =formulas like =SUM(A1:A5)), move with Enter / Tab / arrows,
 * paste a block copied from Excel or Google Sheets, add or remove rows and columns, and save it as CSV. A cell shows its
 * worked-out value; the one you're on shows what you typed, and the bar above it too. Changes are saved as you go.
 */
export function SheetEditor({ sheet, onChange, name = 'sheet' }: { sheet?: Sheet; onChange: (s: Sheet) => void; name?: string }) {
  const [s, setS] = useState<Sheet>(() => sheet && sheet.rows ? sheet : blankSheet());
  const [sel, setSel] = useState({ r: 0, c: 0 });
  // a whole row or column picked by its number / letter: what can be done to it shows above the grid
  const [line, setLine] = useState<{ axis: 'r' | 'c'; i: number } | null>(null);
  const lineDo = (fn: (cur: Sheet) => Sheet, after: { axis: 'r' | 'c'; i: number } | null = line) => { setS(fn); setLine(after); };
  const vals = useMemo(() => evaluate(s), [s]);
  const boxes = useRef(new Map<string, HTMLInputElement | HTMLTextAreaElement>());
  // saved a moment after the last change (and when it closes)
  const latest = useRef(s);
  latest.current = s;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(latest.current), 400);
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); onChange(latest.current); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const at = cellName(sel.r, sel.c);
  const setCell = (key: string, v: string) => setS((cur) => {
    const cells = { ...cur.cells };
    if (v === '') delete cells[key]; else cells[key] = v;
    return { ...cur, cells };
  });
  const fmtAt = (s.fmt || {})[at] || {};
  const setFmt = (key: string, ch: CellFmt | null) => setS((cur) => {
    const fmt = { ...(cur.fmt || {}) };
    const next = ch === null ? {} : { ...(fmt[key] || {}), ...ch };
    (Object.keys(next) as (keyof typeof next)[]).forEach((k) => { if (!next[k]) delete next[k]; });
    if (Object.keys(next).length) fmt[key] = next; else delete fmt[key];
    return { ...cur, fmt };
  });
  const go = (r: number, c: number) => {
    const rr = Math.max(0, Math.min(s.rows - 1, r)), cc = Math.max(0, Math.min(s.cols - 1, c));
    setSel({ r: rr, c: cc });
    setTimeout(() => boxes.current.get(cellName(rr, cc))?.focus(), 0);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, r: number, c: number) => {
    const box = e.currentTarget, atStart = box.selectionStart === 0 && box.selectionEnd === 0, atEnd = box.selectionStart === box.value.length;
    if (e.key === 'Enter') { e.preventDefault(); if (r + 1 >= s.rows) setS((cur) => ({ ...cur, rows: cur.rows + 1 })); go(r + (e.shiftKey ? -1 : 1), c); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); go(r + 1, c); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(r - 1, c); }
    else if (e.key === 'ArrowRight' && atEnd) { e.preventDefault(); go(r, c + 1); }
    else if (e.key === 'ArrowLeft' && atStart) { e.preventDefault(); go(r, c - 1); }
    else if (e.key === 'Escape') box.blur();
  };
  // a block copied from Excel / Google Sheets (tabs and lines) fills cells from this one
  const onPaste = (e: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>, r: number, c: number) => {
    const text = e.clipboardData.getData('text/plain');
    if (!/[\t\n]/.test(text.replace(/\n$/, ''))) return;
    e.preventDefault();
    setS((cur) => pasteInto(cur, { r, c }, text));
  };
  const resize = (dr: number, dc: number) => setS((cur) => {
    const rows = Math.max(1, cur.rows + dr), cols = Math.max(1, Math.min(52, cur.cols + dc));
    // what falls outside the sheet goes
    const cells = Object.fromEntries(Object.entries(cur.cells).filter(([k]) => { const m = /^([A-Z]+)(\d+)$/.exec(k); if (!m) return false; const ci = m[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; return +m[2] <= rows && ci < cols; }));
    return { ...cur, rows, cols, cells };
  });
  // ↔ ↕ dragging a column header's right edge or a row number's bottom edge sizes it; a double-click puts it back
  const COL_W = 96, ROW_H = 28;
  const sizer = (kind: 'w' | 'h', i: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault(); e.stopPropagation();
      const start = kind === 'w' ? e.clientX : e.clientY, from = (s[kind] || {})[i] ?? (kind === 'w' ? COL_W : ROW_H);
      const move = (ev: PointerEvent) => {
        const size = Math.max(kind === 'w' ? 36 : 20, Math.min(kind === 'w' ? 800 : 400, Math.round(from + (kind === 'w' ? ev.clientX : ev.clientY) - start)));
        setS((cur) => ({ ...cur, [kind]: { ...(cur[kind] || {}), [i]: size } }));
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.classList.remove('sheet-sizing'); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
      document.body.classList.add('sheet-sizing');
    },
    onDoubleClick: () => setS((cur) => { const m = { ...(cur[kind] || {}) }; delete m[i]; return { ...cur, [kind]: m }; }),
  });
  const colW = (c: number) => (s.w || {})[c] ?? COL_W, rowH = (r: number) => (s.h || {})[r];
  const filledIn = (dr: number, dc: number) => Object.keys(s.cells).some((k) => { const m = /^([A-Z]+)(\d+)$/.exec(k)!; const ci = m[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; return (dr && +m[2] === s.rows) || (dc && ci === s.cols - 1); });
  const shrink = (dr: number, dc: number) => { if (!filledIn(dr, dc) || confirm(`The last ${dr ? 'row' : 'column'} has something in it. Remove it anyway?`)) resize(-dr, -dc); };

  return (
    <div className="sheet-ed">
      <div className="sheet-bar">
        <b className="sheet-at" aria-label="Cell">{at}</b>
        <input className="sheet-fx" aria-label={`What's in ${at}`} value={s.cells[at] ?? ''} placeholder="Type a value, or a formula like =SUM(A1:A5)"
          onChange={(e) => setCell(at, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(sel.r + 1, sel.c); } }} />
      </div>
      <div className="sheet-tools">
        <label className="sheet-color" title={`Fill colour of ${at}`}>🎨<input type="color" aria-label={`Fill colour of ${at}`} value={fmtAt.bg || '#ffffff'} onChange={(e) => setFmt(at, { bg: e.target.value })} /></label>
        <label className="sheet-color" title={`Text colour of ${at}`}><b style={{ color: fmtAt.fg || 'inherit' }}>A</b><input type="color" aria-label={`Text colour of ${at}`} value={fmtAt.fg || '#000000'} onChange={(e) => setFmt(at, { fg: e.target.value })} /></label>
        {textToggles.map(({ key, label, sample }) => (
          <button key={key} type="button" className={'fclear' + (fmtAt[key] ? ' on' : '')}
            aria-label={`${label} ${at}`} aria-pressed={!!fmtAt[key]} title={`${label} ${at}`}
            onClick={() => setFmt(at, { [key]: !fmtAt[key] })}>{sample}</button>
        ))}
        <button type="button" className={'fclear' + (fmtAt.wrap ? ' on' : '')}
          aria-pressed={!!fmtAt.wrap} onClick={() => setFmt(at, { wrap: !fmtAt.wrap })}>Wrap text</button>
        {Object.keys(fmtAt).length ? <button type="button" className="fclear" title={`Clear formatting for ${at}`} onClick={() => setFmt(at, null)}>⨯ Clear formatting</button> : null}
        <button type="button" className="fclear" onClick={() => resize(1, 0)}>＋ Row</button>
        <button type="button" className="fclear" onClick={() => resize(0, 1)}>＋ Column</button>
        <button type="button" className="fclear" onClick={() => shrink(1, 0)} disabled={s.rows <= 1}>− Row</button>
        <button type="button" className="fclear" onClick={() => shrink(0, 1)} disabled={s.cols <= 1}>− Column</button>
        <button type="button" className="fclear" onClick={() => downloadText('﻿' + toCSV(s), `${name.replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim() || 'sheet'}.csv`, 'text/csv;charset=utf-8')}>⬇️ CSV</button>
        <small className="mu">Formulas: SUM, AVERAGE, MIN, MAX, COUNT, ROUND, IF, + − × ÷. Paste cells from Excel or Google Sheets.</small>
      </div>
      {line ? (
        <div className="sheet-line" role="toolbar" aria-label={line.axis === 'r' ? `Row ${line.i + 1}` : `Column ${colName(line.i)}`}>
          <b>{line.axis === 'r' ? `Row ${line.i + 1}` : `Column ${colName(line.i)}`}</b>
          {line.axis === 'r' ? <>
            <button type="button" className="fclear" onClick={() => lineDo((cur) => insertRows(cur, line.i), { axis: 'r', i: line.i + 1 })}>⬆️ Insert above</button>
            <button type="button" className="fclear" onClick={() => lineDo((cur) => insertRows(cur, line.i + 1))}>⬇️ Insert below</button>
          </> : <>
            <button type="button" className="fclear" onClick={() => lineDo((cur) => insertCols(cur, line.i), { axis: 'c', i: line.i + 1 })}>⬅️ Insert left</button>
            <button type="button" className="fclear" onClick={() => lineDo((cur) => insertCols(cur, line.i + 1))}>➡️ Insert right</button>
          </>}
          <button type="button" className="fclear" onClick={() => lineDo((cur) => clearLine(cur, line.axis, line.i))}>⨯ Clear</button>
          <button type="button" className="fclear" disabled={line.axis === 'r' ? s.rows <= 1 : s.cols <= 1} onClick={() => lineDo((cur) => (line.axis === 'r' ? deleteRow(cur, line.i) : deleteCol(cur, line.i)), null)}>🗑️ Delete</button>
          <button type="button" className="x" aria-label="Done" onClick={() => setLine(null)}>✕</button>
        </div>
      ) : null}
      <div className="sheet-wrap">
        <table className="sheet" style={{ width: 38 + Array.from({ length: s.cols }, (_, c) => colW(c)).reduce((a, b) => a + b, 0) }}>
          <colgroup><col style={{ width: 38 }} />{Array.from({ length: s.cols }, (_, c) => <col key={c} style={{ width: colW(c) }} />)}</colgroup>
          <thead>
            <tr><th className="sheet-corner" />{Array.from({ length: s.cols }, (_, c) => <th key={c} className={(c === sel.c ? 'on' : '') + (line?.axis === 'c' && line.i === c ? ' line-on' : '')} onClick={(e) => { if (!(e.target as HTMLElement).closest('.sheet-cw')) setLine({ axis: 'c', i: c }); }} title={`Column ${colName(c)}: insert, delete or clear`} style={{ cursor: 'pointer' }}>{colName(c)}<span className="sheet-cw" role="separator" aria-orientation="vertical" aria-label={`Resize column ${colName(c)}`} title="Drag to resize · double-click to reset" {...sizer('w', c)} /></th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: s.rows }, (_, r) => (
              <tr key={r} style={rowH(r) ? { height: rowH(r) } : undefined}>
                <th className={(r === sel.r ? 'on' : '') + (line?.axis === 'r' && line.i === r ? ' line-on' : '')} onClick={(e) => { if (!(e.target as HTMLElement).closest('.sheet-rh')) setLine({ axis: 'r', i: r }); }} title={`Row ${r + 1}: insert, delete or clear`} style={{ cursor: 'pointer' }}>{r + 1}<span className="sheet-rh" role="separator" aria-orientation="horizontal" aria-label={`Resize row ${r + 1}`} title="Drag to resize · double-click to reset" {...sizer('h', r)} /></th>
                {Array.from({ length: s.cols }, (_, c) => {
                  const key = cellName(r, c), here = r === sel.r && c === sel.c, v = vals[key];
                  const raw = s.cells[key] ?? '', fmt = s.fmt?.[key];
                  const value = here ? raw : String(showValue(v ?? (raw.startsWith('=') ? '' : raw)));
                  const CellInput = fmt?.wrap ? 'textarea' : 'input';
                  const control = (
                    <CellInput
                      style={cellTextStyle(fmt)}
                      ref={(el: HTMLInputElement | HTMLTextAreaElement | null) => { if (el) boxes.current.set(key, el); else boxes.current.delete(key); }}
                      aria-label={key}
                      value={value}
                      onFocus={() => setSel({ r, c })}
                      onChange={(e) => setCell(key, e.target.value)}
                      onKeyDown={(e) => onKey(e, r, c)}
                      onPaste={(e) => onPaste(e, r, c)}
                    />
                  );
                  return (
                    <td key={c} className={(here ? 'on ' : '') + ((line?.axis === 'r' && line.i === r) || (line?.axis === 'c' && line.i === c) ? 'line-on ' : '') + (typeof v === 'number' ? 'num' : '') + (typeof v === 'string' && v.startsWith('#') ? ' err' : '')} style={fmt?.bg ? { background: fmt.bg } : undefined}>
                      {fmt?.wrap ? <div className="sheet-wrap-cell">
                        <span aria-hidden="true" style={cellTextStyle(fmt)}>{value}{'\u200b'}</span>
                        {control}
                      </div> : control}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** A sheet's first few rows, small, for a note's card (values, not formulas). */
export function SheetPreview({ sheet }: { sheet?: Sheet }) {
  const s = sheet && sheet.rows ? sheet : blankSheet();
  const vals = evaluate(s);
  const rows = Math.min(s.rows, 5), cols = Math.min(s.cols, 4);
  const filled = Object.keys(s.cells).length;
  return (
    <div className="sheet-prev">
      <small className="mu">📊 Sheet · {s.rows} rows × {s.cols} columns{filled ? '' : ' · empty'}</small>
      {filled ? (
        <table><tbody>{Array.from({ length: rows }, (_, r) => <tr key={r}>{Array.from({ length: cols }, (_, c) => { const key = cellName(r, c), v = vals[key], fmt = s.fmt?.[key]; return <td key={c} className={typeof v === 'number' ? 'num' : ''} style={fmt ? { ...cellTextStyle(fmt), background: fmt.bg, whiteSpace: fmt.wrap ? 'pre-wrap' : undefined, overflowWrap: fmt.wrap ? 'anywhere' : undefined } : undefined}>{String(showValue(v ?? ''))}</td>; })}</tr>)}</tbody></table>
      ) : null}
    </div>
  );
}
