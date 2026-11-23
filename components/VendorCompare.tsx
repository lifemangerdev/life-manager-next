'use client';
import { useStore } from '@/lib/store';
import { money, moneyFine } from '@/lib/util';

/** One vendor's offer for a budget item, a row of its ⚖️ Vendor comparison sheet (kept on the item as `cmp`). */
export type Quote = {
  id: number; ven?: string; brand?: string; material?: string; qty?: string | number; unit?: string; price?: string | number;
  delivery?: string; warranty?: string; rating?: string | number; link?: string; notes?: string;
};

const num = (v: any) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
/** Price for one unit: the price ÷ the quantity (1 when none). */
export const perUnit = (q: Quote) => (num(q.price) ? num(q.price) / (num(q.qty) || 1) : 0);
/** The quote with the lowest price per unit (only among those with a price). */
export const cheapest = (qs: Quote[]) => qs.filter((q) => perUnit(q) > 0).sort((a, b) => perUnit(a) - perUnit(b))[0];

// the sheet's columns: [field, heading, type, placeholder]
const COLS: [keyof Quote, string, 'text' | 'number' | 'url', string][] = [
  ['brand', 'Brand / model', 'text', 'e.g. Godrej, model X'],
  ['material', 'Material', 'text', 'e.g. Steel, Teak wood'],
  ['qty', 'Qty', 'number', '1'],
  ['unit', 'Unit', 'text', 'piece, kg, sq ft'],
  ['price', 'Price (₹)', 'number', 'Total for that qty'],
];
const MORE: [keyof Quote, string, 'text' | 'number' | 'url', string][] = [
  ['delivery', 'Delivery', 'text', 'e.g. 3 days, free'],
  ['warranty', 'Warranty', 'text', 'e.g. 1 year'],
  ['rating', 'Rating (1-5)', 'number', '4'],
  ['link', 'Link', 'url', 'https://…'],
  ['notes', 'Notes', 'text', 'Quality, terms…'],
];

/**
 * ⚖️ A budget item's vendor comparison: each vendor's brand, material, quantity, unit and price side by side, with the
 * price per unit worked out and the lowest marked 🏆. ✅ Choose makes that vendor's per-unit price the item's current
 * price and adds the vendor to where you buy it.
 */
export function VendorCompare({ b }: { b: any }) {
  const { list, patch } = useStore();
  const row = list('bud').find((x: any) => String(x.id) === String(b.id)) || b;
  const qs: Quote[] = Array.isArray(row.cmp) ? row.cmp : [];
  const save = (next: Quote[], extra: Record<string, any> = {}) => patch('bud', row.id, { cmp: next, ...extra, edited: new Date().toISOString() });
  const set = (id: number, k: keyof Quote, v: string) => { const cur = qs.find((q) => q.id === id); if (cur && String(cur[k] ?? '') !== v) save(qs.map((q) => (q.id === id ? { ...q, [k]: v } : q))); };
  const addRow = (from?: Quote) => save([...qs, { ...(from || { unit: row.baseUnit || '' }), id: Date.now(), ...(from ? { ven: '' } : {}) }]);
  const del = (id: number) => save(qs.filter((q) => q.id !== id), row.cmpPick === id ? { cmpPick: null } : {});
  const best = cheapest(qs);
  const choose = (q: Quote) => {
    const merch: string[] = [].concat(row.merch || []).map(String);
    const ven = String(q.ven || '').trim();
    save(qs, { cmpPick: q.id, ...(perUnit(q) ? { cur: Math.round(perUnit(q) * 100) / 100 } : {}), ...(ven && !merch.some((m) => m.toLowerCase() === ven.toLowerCase()) ? { merch: [...merch, ven] } : {}) });
  };
  const vendors = [...new Set([...list('ven').map((v: any) => String(v.name || '').trim()), ...[].concat(row.merch || []).map(String)].filter(Boolean))].sort();
  const cell = (q: Quote, [k, l, t, ph]: (typeof COLS)[number]) => (
    <td key={k}><input key={`${q.id}-${k}-${q[k] ?? ''}`} type={t === 'number' ? 'text' : t} inputMode={t === 'number' ? 'decimal' : undefined} defaultValue={String(q[k] ?? '')} placeholder={ph} aria-label={`${l} from ${q.ven || 'this vendor'}`}
      onBlur={(e) => set(q.id, k, e.target.value.trim())} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></td>
  );
  return (
    <div className="card vcmp">
      <div className="lbar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0 }}>⚖️ Vendor comparison {qs.length ? <span className="mu">({qs.length})</span> : null}</h3>
        <button type="button" className="fclear" onClick={() => addRow()}>＋ Add vendor</button>
      </div>
      <p className="mu" style={{ margin: '6px 0 10px', fontSize: 13 }}>Each vendor’s offer side by side: brand, material, quantity and price. The price per unit is worked out, and 🏆 marks the lowest. ✅ Choose makes it this item’s current price and adds the vendor to where you buy it.</p>
      {qs.length ? (
        <div className="tw"><table className="vcmp-t">
          <thead><tr><th>Vendor</th>{COLS.map(([k, l]) => <th key={k}>{l}</th>)}<th>Per unit</th>{MORE.map(([k, l]) => <th key={k}>{l}</th>)}<th aria-label="Actions" /></tr></thead>
          <tbody>
            {qs.map((q) => {
              const pu = perUnit(q), isBest = !!best && best.id === q.id && qs.filter((x) => perUnit(x) > 0).length > 1, picked = row.cmpPick === q.id;
              return (
                <tr key={q.id} className={(isBest ? 'vcmp-best' : '') + (picked ? ' vcmp-pick' : '')}>
                  <td><input key={`${q.id}-ven-${q.ven ?? ''}`} list="vcmp-vendors" defaultValue={q.ven || ''} placeholder="Shop, brand or person" aria-label="Vendor"
                    onBlur={(e) => set(q.id, 'ven', e.target.value.trim())} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
                    {picked ? <small className="vcmp-tag">✅ Chosen</small> : null}{isBest ? <small className="vcmp-tag">🏆 Best price</small> : null}</td>
                  {COLS.map((c) => cell(q, c))}
                  <td className="vcmp-pu">{pu ? <b>{moneyFine(pu)}</b> : '—'}{pu && q.unit ? <small className="mu"> / {q.unit}</small> : null}{pu && best && !isBest && perUnit(best) ? <small className="mu vcmp-more">+{money(pu - perUnit(best))} ({Math.round(((pu - perUnit(best)) / perUnit(best)) * 100)}%)</small> : null}</td>
                  {MORE.map((c) => cell(q, c))}
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="fclear" disabled={picked} title="Choose this vendor: its per-unit price becomes the item's current price" onClick={() => choose(q)}>✅ Choose</button>
                    <button type="button" className="fclear" title="A copy of this row, for another vendor" aria-label={`Copy the row for ${q.ven || 'this vendor'}`} onClick={() => addRow(q)}>⧉</button>
                    <button type="button" className="x" title="Remove this vendor" aria-label={`Remove ${q.ven || 'this vendor'}`} onClick={() => del(q.id)}>✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      ) : <p className="mu" style={{ margin: 0 }}>No vendors yet: ＋ Add vendor to compare their prices, materials and quantities.</p>}
      <datalist id="vcmp-vendors">{vendors.map((v) => <option key={v} value={v} />)}</datalist>
    </div>
  );
}
