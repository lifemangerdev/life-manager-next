'use client';

import { useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { bizCatList, bizIds, BIZ_CATS_KEY } from '@/lib/config';
import { FIN_CATS_KEY } from '@/lib/categories';
import { planImport, Table, tableFromCells, tableFromCSV, tableFromPages, TextItem } from '@/lib/budget-import';
import { loadXlsx } from '@/lib/export';
import { sheetCsvUrl } from '@/lib/importRows';
import { Popup } from './ui';

async function readTable(file: File): Promise<Table> {
  if (/\.xlsx?$/i.test(file.name)) {
    const xlsx = await loadXlsx();
    const workbook = xlsx.read(await file.arrayBuffer());
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return tableFromCells(xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true }));
  }
  if (!/\.pdf$/i.test(file.name)) return tableFromCSV(await file.text(), /\.tsv$/i.test(file.name) ? '\t' : ',');
  const { pdfjs } = await import('@/lib/docscan');
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const pages: TextItem[][] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const text = await (await doc.getPage(i)).getTextContent();
      pages.push((text.items as any[]).map((t) => ({ str: t.str, x: t.transform[4], y: t.transform[5] })));
    }
    return tableFromPages(pages);
  } finally {
    await doc.destroy();
  }
}

type Destination = { biz: string; name: string; share: 'Personal' | 'Work' };

export function BudgetImport({ destinations, onDone }: { destinations: Destination[]; onDone: (rows: any[]) => void }) {
  const { list, add, transaction, readOnly } = useStore();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState(0);
  const [table, setTable] = useState<Table | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const [paste, setPaste] = useState('');
  const request = useRef<AbortController | null>(null);
  const destination = destinations[target] || destinations[0];
  if (!destination || readOnly) return null;
  const { biz, name, share } = destination;
  const catKey = share === 'Work' ? BIZ_CATS_KEY : FIN_CATS_KEY;
  const planFor = (source: Table, id: number) => {
    const existing = list('bud').filter((row: any) => {
      if (biz) return bizIds(row).includes(biz);
      if (share === 'Work') return row.share === 'Work' || row.share === 'Both' || bizIds(row).length > 0;
      return row.share === 'Both' || (row.share !== 'Work' && !bizIds(row).length);
    });
    return planImport(source, existing, share === 'Work' ? bizCatList(list, biz ? [biz] : []) : list(catKey), biz ? { share, biz: [biz] } : { share }, id);
  };
  const plan = table ? planFor(table, 0) : null;
  const close = () => {
    request.current?.abort();
    request.current = null;
    setOpen(false);
    setTable(null);
    setBusy(false);
    setErr('');
    setLink('');
    setPaste('');
  };
  const preview = async (load: (signal: AbortSignal) => Promise<Table>, error: string) => {
    request.current?.abort();
    const active = new AbortController();
    request.current = active;
    setBusy(true);
    setErr('');
    try {
      const source = await load(active.signal);
      if (active.signal.aborted) return;
      const draft = planFor(source, 0);
      if (!draft.columns.includes('name') || !(draft.rows.length + draft.skipped.length)) {
        setErr('No budget items found. Use a first row with a Name or Item heading.');
      } else setTable(source);
    } catch {
      if (!active.signal.aborted) setErr(error);
    } finally {
      if (request.current === active) {
        request.current = null;
        setBusy(false);
      }
    }
  };
  const fromLink = () => {
    const url = sheetCsvUrl(link);
    if (!url) { setErr('Enter a Google Sheets link.'); return; }
    void preview(async (signal) => {
      const response = await fetch(url, { signal });
      if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error();
      return tableFromCSV(await response.text());
    }, 'Couldn’t open that sheet. Share it as “Anyone with the link can view”, or paste its cells below.');
  };
  const save = () => {
    if (!table || !plan?.rows.length) return;
    const nextId = (key: string) => list(key).reduce((first: number, row: any) => {
      const next = Number(row.id) + 1;
      return Number.isSafeInteger(next) ? Math.max(first, next) : first;
    }, Date.now());
    const current = planFor(table, nextId('bud'));
    if (!current.rows.length) return;
    const added = () => {
      const catId = nextId(catKey);
      const created = new Date().toISOString();
      current.newCats.forEach((name, i) => add(catKey, { id: catId + i, name, icon: '', subs: [], created }));
      current.rows.forEach((row) => add('bud', row));
      onDone(current.rows);
    };
    if (transaction) transaction(added); else added();
    close();
  };
  return (
    <>
      <button type="button" className="fclear imp-btn" onClick={() => { setTarget(0); setOpen(true); }}>📥 Import budget</button>
      {open ? (
        <Popup title={`📥 Import into ${name}`} onClose={close}>
          {!plan ? (
            <div className="imp">
              {destinations.length > 1 ? <label>Import into<select value={target} onChange={(e) => setTarget(Number(e.target.value))} disabled={busy}>
                {destinations.map((item, index) => <option key={`${item.share}-${item.biz}`} value={index}>{item.name}</option>)}
              </select></label> : null}
              <p className="mu" style={{ margin: 0 }}>Use a heading row with Name or Item, plus columns such as Category, Quantity, Unit Price, and Total. Excel imports use the first worksheet.</p>
              <label>Excel, CSV, TSV, or PDF file<input type="file" accept=".xlsx,.xls,.csv,.tsv,.pdf" disabled={busy} onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (file) void preview(() => readTable(file), 'Couldn’t read that file. Check the file format, or try exporting it as CSV.');
              }} /></label>
              <label>Google Sheets link<span className="imp-row"><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" />
                <button type="button" className="fclear" disabled={!link.trim() || busy} onClick={fromLink}>Open</button>
              </span></label>
              <label>Or paste cells from Excel or Google Sheets<textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Name\tCategory\tQuantity\tUnit Price'} /></label>
              <button type="button" className="btn" disabled={!paste.trim() || busy} onClick={() => void preview(async () => tableFromCSV(paste, paste.includes('\t') ? '\t' : ','), 'Couldn’t read the pasted cells.')}>Preview pasted cells</button>
              {busy ? <p role="status">Reading…</p> : null}
              {err ? <p role="alert" style={{ color: 'var(--rd)' }}>{err}</p> : null}
            </div>
          ) : (
            <>
              <p><b>{plan.rows.length}</b> new item{plan.rows.length === 1 ? '' : 's'} to add. <b>{plan.skipped.length}</b> skipped as existing or repeated.{plan.newCats.length ? <> <b>{plan.newCats.length}</b> new categor{plan.newCats.length === 1 ? 'y' : 'ies'} will be created ({plan.newCats.join(', ')}).</> : null}</p>
              {plan.skipped.length ? (
                <details><summary>Skipped ({plan.skipped.length})</summary><ul className="mu" style={{ fontSize: 13 }}>{plan.skipped.map((s, i) => <li key={i}>{s.name}{s.like !== s.name ? ` (similar to “${s.like}”)` : ''}</li>)}</ul></details>
              ) : null}
              <details open><summary>To add ({plan.rows.length})</summary>
                <div className="tw" style={{ maxHeight: 300 }}><table><thead><tr><th>Name</th><th>Category</th>{plan.columns.includes('pcatg') ? <th>Product category</th> : null}<th>Repeat</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>
                  {plan.rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.cat}</td>{plan.columns.includes('pcatg') ? <td>{r.pcatg?.join(', ')}</td> : null}<td>{r.rec}</td><td>{r.qty}</td><td>{r.ideal ?? ''}</td><td>{r.lim ?? ''}</td></tr>)}
                </tbody></table></div>
              </details>
              <div className="modal-act">
                <button type="button" className="fclear" onClick={() => setTable(null)}>Back</button>
                <button type="button" className="btn" disabled={!plan.rows.length} onClick={save}>Add {plan.rows.length} item{plan.rows.length === 1 ? '' : 's'}</button>
              </div>
            </>
          )}
        </Popup>
      ) : null}
    </>
  );
}
