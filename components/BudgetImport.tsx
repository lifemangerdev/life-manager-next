'use client';
import { ChangeEvent, useState } from 'react';
import { useStore } from '@/lib/store';
import { BIZ_CATS_KEY } from '@/lib/config';
import { FIN_CATS_KEY } from '@/lib/categories';
import { ImportPlan, planImport, Table, tableFromCSV, tableFromPages, TextItem } from '@/lib/budget-import';
import { Popup } from './ui';

async function readTable(file: File): Promise<Table> {
  if (!/\.pdf$/i.test(file.name)) return tableFromCSV(await file.text());
  const { pdfjs } = await import('@/lib/docscan');
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: TextItem[][] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const text = await (await doc.getPage(i)).getTextContent();
    pages.push((text.items as any[]).map((t) => ({ str: t.str, x: t.transform[4], y: t.transform[5] })));
  }
  return tableFromPages(pages);
}

/** ⬆️ Budget items from a PDF report or CSV, into this tab: nothing is saved until you've seen what it found. */
export function BudgetImport({ biz, bizName, onDone }: { biz: string; bizName: string; onDone: (rows: any[]) => void }) {
  const { list, setKey } = useStore();
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const catKey = biz ? BIZ_CATS_KEY : FIN_CATS_KEY;
  const mine = list('bud').filter((b: any) => (biz ? [].concat(b.biz ?? []).map(String).includes(biz) : b.share !== 'Work'));
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setErr('');
    try {
      const t = await readTable(f);
      const p = planImport(t, mine, list(catKey), biz ? { share: 'Work', biz: [biz] } : { share: 'Personal' }, Date.now());
      if (!p.columns.includes('name') || !(p.rows.length + p.skipped.length)) setErr('Couldn’t find a table with a Name column in that file.');
      else setPlan(p);
    } catch { setErr('Couldn’t read that file. Check your internet connection, or try a CSV.'); }
    setBusy(false);
  };
  const save = () => {
    if (!plan) return;
    if (plan.newCats.length) setKey(catKey, [...list(catKey), ...plan.newCats.map((name, i) => ({ id: Date.now() + 100000 + i, name, icon: '', subs: [], created: new Date().toISOString() }))]);
    setKey('bud', [...list('bud'), ...plan.rows]);
    onDone(plan.rows);
    setPlan(null);
  };
  return (
    <>
      <label className="fclear bud-import" style={{ cursor: 'pointer' }}>
        {busy ? 'Reading…' : '⬆️ Import'}
        <input type="file" accept=".pdf,.csv,application/pdf,text/csv" hidden onChange={pick} />
      </label>
      {err ? <small role="alert" style={{ color: 'var(--rd)' }}> {err}</small> : null}
      {plan ? (
        <Popup title={`⬆️ Import into ${bizName}`} onClose={() => setPlan(null)}>
          <p><b>{plan.rows.length}</b> new item{plan.rows.length === 1 ? '' : 's'} to add. <b>{plan.skipped.length}</b> left out as already there or repeated.{plan.newCats.length ? <> <b>{plan.newCats.length}</b> new categor{plan.newCats.length === 1 ? 'y' : 'ies'}: {plan.newCats.join(', ')}.</> : null}</p>
          {plan.skipped.length ? (
            <details><summary>Left out ({plan.skipped.length})</summary><ul className="mu" style={{ fontSize: 13 }}>{plan.skipped.map((s, i) => <li key={i}>{s.name}{s.like !== s.name ? ` (similar to “${s.like}”)` : ''}</li>)}</ul></details>
          ) : null}
          <details open><summary>To add ({plan.rows.length})</summary>
            <div className="tw" style={{ maxHeight: 300 }}><table><thead><tr><th>Name</th><th>Category</th><th>Repeat</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>
              {plan.rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.cat}</td><td>{r.rec}</td><td>{r.qty}</td><td>{r.ideal || ''}</td><td>{r.lim || ''}</td></tr>)}
            </tbody></table></div>
          </details>
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setPlan(null)}>Cancel</button>
            <button type="button" className="btn" disabled={!plan.rows.length} onClick={save}>Add {plan.rows.length} item{plan.rows.length === 1 ? '' : 's'}</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}
