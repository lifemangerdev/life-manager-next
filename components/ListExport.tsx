'use client';
import { useRef, useState } from 'react';
import { listSheets, Sheet, toCSV, toExcel, toGoogleSheets, toPDF, toPNG } from '@/lib/export';

/**
 * ⬇️ Export for one tab of a page (e.g. each Places tab): its list as it's shown now (filters, search, sort; ticked rows
 * only if any are ticked) as Excel, PDF, CSV or for Google Sheets. `sheet` gives the rows when the tab isn't a list
 * (e.g. Overview); otherwise the list on screen is used. `root` is what PDF (and, with `image`, a 🖼️ PNG image) draws: the
 * page by default.
 */
export function ListExport({ title, sheet, root, image }: { title: string; sheet?: () => Sheet; root?: () => HTMLElement | null; image?: boolean }) {
  const box = useRef<HTMLDetailsElement>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(0);
  const sheets = () => (sheet ? [sheet()] : listSheets()).filter((s) => s.rows.length).map((s, i, all) => ({ ...s, name: all.length > 1 && s.name ? `${title} - ${s.name}` : title }));
  const run = async (label: string, work: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(label); setMsg('');
    await new Promise((r) => setTimeout(r, 30));
    try {
      const m = await work();
      setMsg(m || '');
      if (!m && box.current) box.current.open = false;
    } catch { setMsg(`Couldn’t make the ${label}. Check your internet connection and try again.`); }
    setBusy('');
  };
  const data = (label: string, one: (s: Sheet) => Promise<unknown> | unknown) => run(label, async () => {
    const all = sheets();
    if (!all.length) return 'Nothing to export in this tab.';
    for (const s of all) await one(s);
  });
  const drawn = (label: string, make: (el: HTMLElement, title: string) => Promise<string | void>) => run(label, async () => {
    const el = root ? root() : box.current?.closest('.page-body') as HTMLElement | null;
    if (!el) return 'Couldn’t find the page.';
    return make(el, title);
  });
  const pdf = () => drawn('PDF', toPDF);
  return (
    <details className="xport" ref={box}>
      <summary>⬇️ Export</summary>
      <div className="xport-m">
        <small className="mu">{busy ? `Making the ${busy}…` : 'This tab, with its filters. Ticked rows only, if any are ticked.'}</small>
        <button type="button" disabled={!!busy} onClick={() => data('Excel file', toExcel)}>📗 Excel (.xlsx)</button>
        <button type="button" disabled={!!busy} onClick={pdf}>📕 PDF</button>
        {image ? <button type="button" disabled={!!busy} onClick={() => drawn('image', toPNG)}>🖼️ PNG image</button> : null}
        <button type="button" disabled={!!busy} onClick={() => data('CSV', toCSV)}>📄 CSV</button>
        <button type="button" disabled={!!busy} onClick={() => run('copy', async () => { const all = sheets(); if (!all.length) return 'Nothing to export in this tab.'; await toGoogleSheets(all[0]); setCopied(all[0].rows.length); return ' '; })}>📊 Google Sheets</button>
        {copied ? (
          <div className="xport-gs" role="status">
            <b>✓ Copied {copied.toLocaleString('en-IN')} row{copied === 1 ? '' : 's'}.</b>
            <a className="btn" href="https://sheets.new" target="_blank" rel="noopener noreferrer" onClick={() => setTimeout(() => setCopied(0), 500)}>Open a new Google Sheet ↗</a>
            <small className="mu">…then click cell A1 and press Ctrl + V (⌘ V on a Mac) to paste.</small>
          </div>
        ) : null}
        {msg.trim() ? <small className="xport-n" role="status">{msg}</small> : null}
      </div>
    </details>
  );
}
