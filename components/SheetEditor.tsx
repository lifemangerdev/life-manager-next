'use client';
import { ClipboardEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { blankSheet, cellName, colName, evaluate, pasteInto, Sheet, showValue, toCSV } from '@/lib/sheet';
import { downloadText } from '@/lib/contacts-io';

/**
 * 📊 A spreadsheet in a note: type in cells (numbers, text or =formulas like =SUM(A1:A5)), move with Enter / Tab / arrows,
 * paste a block copied from Excel or Google Sheets, add or remove rows and columns, and save it as CSV. A cell shows its
 * worked-out value; the one you're on shows what you typed, and the bar above it too. Changes are saved as you go.
 */
export function SheetEditor({ sheet, onChange, name = 'sheet' }: { sheet?: Sheet; onChange: (s: Sheet) => void; name?: string }) {
  const [s, setS] = useState<Sheet>(() => sheet && sheet.rows ? sheet : blankSheet());
  const [sel, setSel] = useState({ r: 0, c: 0 });
  const vals = useMemo(() => evaluate(s), [s]);
  const boxes = useRef(new Map<string, HTMLInputElement>());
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
  const go = (r: number, c: number) => {
    const rr = Math.max(0, Math.min(s.rows - 1, r)), cc = Math.max(0, Math.min(s.cols - 1, c));
    setSel({ r: rr, c: cc });
    setTimeout(() => boxes.current.get(cellName(rr, cc))?.focus(), 0);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    const box = e.currentTarget, atStart = box.selectionStart === 0 && box.selectionEnd === 0, atEnd = box.selectionStart === box.value.length;
    if (e.key === 'Enter') { e.preventDefault(); if (r + 1 >= s.rows) setS((cur) => ({ ...cur, rows: cur.rows + 1 })); go(r + (e.shiftKey ? -1 : 1), c); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); go(r + 1, c); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(r - 1, c); }
    else if (e.key === 'ArrowRight' && atEnd) { e.preventDefault(); go(r, c + 1); }
    else if (e.key === 'ArrowLeft' && atStart) { e.preventDefault(); go(r, c - 1); }
    else if (e.key === 'Escape') box.blur();
  };
  // a block copied from Excel / Google Sheets (tabs and lines) fills cells from this one
  const onPaste = (e: ClipboardEvent<HTMLInputElement>, r: number, c: number) => {
    const text = e.clipboardData.getData('text/plain');
    if (!/[\t\n]/.test(text.replace(/\n$/, ''))) return;
    e.preventDefault();
    setS((cur) => pasteInto(cur, { r, c }, text));
  };
  const resize = (dr: number, dc: number) => setS((cur) => {
    const rows = Math.max(1, cur.rows + dr), cols = Math.max(1, Math.min(52, cur.cols + dc));
    // what falls outside the sheet goes
    const cells = Object.fromEntries(Object.entries(cur.cells).filter(([k]) => { const m = /^([A-Z]+)(\d+)$/.exec(k); if (!m) return false; const ci = m[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; return +m[2] <= rows && ci < cols; }));
    return { rows, cols, cells };
  });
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
        <button type="button" className="fclear" onClick={() => resize(1, 0)}>＋ Row</button>
        <button type="button" className="fclear" onClick={() => resize(0, 1)}>＋ Column</button>
        <button type="button" className="fclear" onClick={() => shrink(1, 0)} disabled={s.rows <= 1}>− Row</button>
        <button type="button" className="fclear" onClick={() => shrink(0, 1)} disabled={s.cols <= 1}>− Column</button>
        <button type="button" className="fclear" onClick={() => downloadText('﻿' + toCSV(s), `${name.replace(/[^\p{L}\p{N} _-]+/gu, ' ').trim() || 'sheet'}.csv`, 'text/csv;charset=utf-8')}>⬇️ CSV</button>
        <small className="mu">Formulas: SUM, AVERAGE, MIN, MAX, COUNT, ROUND, IF, + − × ÷. Paste cells from Excel or Google Sheets.</small>
      </div>
      <div className="sheet-wrap">
        <table className="sheet">
          <thead>
            <tr><th className="sheet-corner" />{Array.from({ length: s.cols }, (_, c) => <th key={c} className={c === sel.c ? 'on' : ''}>{colName(c)}</th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: s.rows }, (_, r) => (
              <tr key={r}>
                <th className={r === sel.r ? 'on' : ''}>{r + 1}</th>
                {Array.from({ length: s.cols }, (_, c) => {
                  const key = cellName(r, c), here = r === sel.r && c === sel.c, v = vals[key];
                  const raw = s.cells[key] ?? '';
                  return (
                    <td key={c} className={(here ? 'on ' : '') + (typeof v === 'number' ? 'num' : '') + (typeof v === 'string' && v.startsWith('#') ? ' err' : '')}>
                      <input
                        ref={(el) => { if (el) boxes.current.set(key, el); else boxes.current.delete(key); }}
                        aria-label={key}
                        value={here ? raw : String(showValue(v ?? (raw.startsWith('=') ? '' : raw)))}
                        onFocus={() => setSel({ r, c })}
                        onChange={(e) => setCell(key, e.target.value)}
                        onKeyDown={(e) => onKey(e, r, c)}
                        onPaste={(e) => onPaste(e, r, c)}
                      />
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
        <table><tbody>{Array.from({ length: rows }, (_, r) => <tr key={r}>{Array.from({ length: cols }, (_, c) => { const v = vals[cellName(r, c)]; return <td key={c} className={typeof v === 'number' ? 'num' : ''}>{String(showValue(v ?? ''))}</td>; })}</tr>)}</tbody></table>
      ) : null}
    </div>
  );
}
