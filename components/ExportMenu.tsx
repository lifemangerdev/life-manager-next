'use client';
import { RefObject, useRef, useState } from 'react';
import { pageSheets, Sheet, toCSV, toExcel, toGoogleSheets, toPDF, toPNG } from '@/lib/export';

/** ⬇️ Export this page as it's set up now (its tab, view, filters, sort and ticks): as data, or as it looks. */
export function ExportMenu({ root, title }: { root: RefObject<HTMLDivElement | null>; title: string }) {
  const box = useRef<HTMLDetailsElement>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const run = async (label: string, work: (el: HTMLElement) => Promise<string | void>) => {
    if (!root.current || busy) return;
    setBusy(label); setMsg('');
    await new Promise((r) => setTimeout(r, 30)); // let "Making…" show before the work starts
    try {
      const m = await work(root.current);
      setMsg(m || '');
      if (!m && box.current) box.current.open = false;
    } catch { setMsg(`Couldn’t make the ${label}. Check your internet connection and try again.`); }
    setBusy('');
  };
  const data = (label: string, one: (s: Sheet) => Promise<string | void> | string | void) => run(label, async (el) => {
    const all = pageSheets(el, title);
    if (!all.length) return 'No table on this page: use PDF or PNG.';
    let m: string | void = '';
    for (const s of all) m = (await one(s)) || m;
    return m;
  });
  return (
    <details className="xport" ref={box}>
      <summary>⬇️ Export</summary>
      <div className="xport-m">
        <small className="mu">{busy ? `Making the ${busy}…` : 'This view, with its filters. Ticked rows only, if any are ticked.'}</small>
        <button type="button" disabled={!!busy} onClick={() => data('Excel file', (s) => toExcel(s))}>📗 Excel (.xlsx)</button>
        <button type="button" disabled={!!busy} onClick={() => run('PDF', (el) => toPDF(el, title))}>📕 PDF</button>
        <button type="button" disabled={!!busy} onClick={() => run('image', (el) => toPNG(el, title))}>🖼️ PNG image</button>
        <button type="button" disabled={!!busy} onClick={() => data('CSV', (s) => toCSV(s))}>📄 CSV</button>
        <button type="button" disabled={!!busy} onClick={() => data('copy', async (s) => ((await toGoogleSheets(s)) ? '✓ Copied: click cell A1 in the new sheet and paste.' : '✓ Copied: open sheets.new and paste.'))}>📊 Google Sheets</button>
        {msg ? <small className="xport-n" role="status">{msg}</small> : null}
      </div>
    </details>
  );
}
