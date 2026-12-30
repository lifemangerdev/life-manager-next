'use client';
import { stockAs } from '@/lib/budstock';
import { budgetAreaChanges } from '@/lib/budgetAreaSync';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { bizCatList, bizIds, C } from '@/lib/config';
import { FIN_CATS_KEY } from '@/lib/categories';
import { Popup } from './ui';

export const KEEP = '', CLEAR = '-';
/** The changes to save from the bulk form: fields left on "Don't change" are skipped, and "Clear" empties one. */
export function bulkChanges(v: Record<string, string>) {
  const out: Record<string, any> = {};
  Object.entries(v).forEach(([k, x]) => {
    const t = String(x ?? '').trim();
    if (t === KEEP) return;
    if (k === 'stock') out.stock = t === 'In stock';
    else if (k === 'important' || k === 'urgent') out[k] = t === 'Yes';
    else if (k === 'merch' || k === 'season') out[k] = t === CLEAR ? [] : [t];
    else if (k === 'color' || k === 'material') out[k] = t === CLEAR ? [] : t.split(',').map((c) => c.trim()).filter((c, i, a) => c && a.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i);
    else if (k === 'sub') return;
    else out[k] = t === CLEAR ? '' : t;
  });
  if (v.cat && v.cat !== CLEAR && v.sub) out.cat = `${v.cat} › ${v.sub}`;
  // a new repeat clears dates that belonged to the old one
  if (v.rec) { if (v.rec !== 'Weekly') out.days = []; if (!['Monthly', 'Quarterly', 'Yearly'].includes(v.rec)) out.mday = ''; if (v.rec !== 'Yearly') out.ymon = ''; }
  if (v.use && v.use !== 'Weekly') out.useDays = [];
  if (v.payType === 'Free') {
    Object.assign(out, {
      min: '', cur: '', ideal: '', lim: 0, buyPrice: '', basePrice: '',
      minName: '', minUrl: '', minBrand: [], curName: '', curUrl: '', curBrand: [], idealName: '', idealUrl: '', idealBrand: [],
      ctype: '', cdir: '', emiDownPayment: '', emiTotal: '', emiAmount: '', rec: '', days: [], mday: '', ymon: '', due: '',
    });
  } else if (v.payType === 'Cash') {
    Object.assign(out, { emiDownPayment: '', emiTotal: '', emiAmount: '' });
  }
  return out;
}

const opts = (n: string) => (C.bud.f.find((f) => f.n === n)?.o || []) as string[];
const FIELDS: [string, string, string[]][] = [
  ['payType', '💳 Payment type', opts('payType')], ['ctype', '📐 Cost type', opts('ctype')], ['cdir', '🧭 Direct / Indirect', opts('cdir')], ['rec', '🔁 Payment recurring', opts('rec')], ['use', '♻️ Usage recurring', opts('use')],
  ['nw', '⚖️ Need / Want', opts('nw')], ['important', '📌 Important?', ['Yes', 'No']], ['urgent', '🚨 Urgent?', ['Yes', 'No']], ['kind', '📦 Service / Goods', opts('kind')], ['stock', '📦 Stock', ['In stock', 'Out of stock']], ['season', '🌦️ Season', opts('season')], ['gender', '🚻 For which gender', opts('gender')],
];

/** ✏️ Change the ticked budget items together. */
export function BulkBudget({ rows, onDone }: { rows: any[]; onDone: (pairs: [any, any][]) => void }) {
  const { list, patch } = useStore();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const set = (k: string, x: string) => setV((o) => ({ ...o, [k]: x, ...(k === 'cat' ? { sub: '' } : {}) }));
  // the categories these items use: business ones for work, personal otherwise (both when the selection is mixed)
  const work = rows.some((r) => r.share === 'Work'), personal = rows.some((r) => r.share !== 'Work');
  const scopes = [...new Set(rows.flatMap((r) => bizIds(r)))];
  const cats = [...(work ? bizCatList(list, scopes) : []), ...(personal ? list(FIN_CATS_KEY) : [])].filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i);
  const subs: string[] = cats.find((c) => c.name === v.cat)?.subs || [];
  const known = (k: string) => [...new Set(list('bud').flatMap((b: any) => [].concat(b[k] || []).map((x) => String(x).trim())).filter(Boolean))].sort();
  const ch = bulkChanges(v), n = Object.keys(ch).length;
  const save = () => {
    const now = new Date().toISOString();
    // 📦 in / out of stock: all of each item's qty, or none
    const each = (r: any) => ({ ...ch, ...('cat' in ch || 'area' in ch ? budgetAreaChanges(list, { ...r, ...ch }, 'area' in ch ? 'area' : 'cat') : {}), ...('stock' in ch ? stockAs(r, !!ch.stock) : {}), edited: now });
    const pairs = rows.map((r) => [r, { ...r, ...each(r) }] as [any, any]);
    pairs.forEach(([r]) => patch('bud', r.id, each(r)));
    onDone(pairs);
    setOpen(false); setV({});
  };
  const select = (k: string, l: string, o: string[], clear = true) => (
    <label key={k}>{l}
      <select value={v[k] || ''} onChange={(e) => set(k, e.target.value)}>
        <option value="">Don’t change</option>
        {o.map((x) => <option key={x}>{x}</option>)}
        {clear ? <option value={CLEAR}>Clear</option> : null}
      </select>
    </label>
  );
  const text = (k: string, l: string, ph: string) => (
    <label key={k}>{l}
      <input value={v[k] || ''} list={`bulk-${k}`} placeholder={ph} onChange={(e) => set(k, e.target.value)} autoComplete="off" />
      <datalist id={`bulk-${k}`}>{known(k).map((x) => <option key={x} value={x} />)}</datalist>
    </label>
  );
  return (
    <>
      <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(true)}>✏️ Edit {rows.length}</button>
      {open ? (
        <Popup title={`✏️ Edit ${rows.length} budget item${rows.length === 1 ? '' : 's'}`} onClose={() => setOpen(false)}>
          <div className="bulk-grid">
            {select('cat', '🏷️ Category', cats.map((c) => c.name))}
            {subs.length && v.cat !== CLEAR ? select('sub', '🗂️ Sub-category', subs, false) : null}
            {text('material', '🧵 Material types (comma-separated)', 'Don’t change, or e.g. Cotton, Steel')}
            {text('color', '🎨 Colours (comma-separated)', 'Don’t change, or e.g. Black, White')}
            {FIELDS.map(([k, l, o]) => select(k, l, o, !['rec', 'stock', 'payType', 'important', 'urgent'].includes(k)))}
          </div>
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn" disabled={!n} onClick={save}>{n ? `Change ${rows.length} item${rows.length === 1 ? '' : 's'}` : 'Pick something to change'}</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}
