'use client';
import { useState } from 'react';
import { C } from '@/lib/config';
import { useStore } from '@/lib/store';
import { Popup } from './ui';

/** ✏️ Food logger › the ticked meals changed together: date, meal, time, homemade or outside, made by (the rest stays). */
export function BulkMeal({ rows, onDone }: { rows: any[]; onDone: () => void }) {
  const { list, patch } = useStore();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const set = (k: string, x: string) => setV((cur) => ({ ...cur, [k]: x }));
  const changed = Object.values(v).some(Boolean);
  const close = () => { setOpen(false); setV({}); };
  const opts = (n: string) => ((C.meal.f.find((f) => f.n === n)?.o || []) as string[]);
  const makers = [...new Set([...list('con').map((c: any) => c.name), ...list('ven').map((x: any) => x.name), ...list('meal').map((m: any) => m.madeBy)].map((x: any) => String(x || '').trim()).filter(Boolean))].sort();
  const conNames = new Set(list('con').map((c: any) => String(c.name || '').trim().toLowerCase()).filter(Boolean));
  const venNames = new Set(list('ven').map((x: any) => String(x.name || '').trim().toLowerCase()).filter(Boolean));
  const setMadeBy = (name: string) => {
    const low = name.trim().toLowerCase();
    setV((cur) => {
      const next: Record<string, string> = { ...cur, madeBy: name };
      // Organization => Outside, person (contact) => Homemade
      if (low && venNames.has(low)) next.source = 'Outside';
      else if (low && conNames.has(low)) next.source = 'Homemade';
      return next;
    });
  };
  const save = () => {
    const edited = new Date().toISOString();
    const ch: Record<string, any> = Object.fromEntries(Object.entries(v).filter(([, x]) => x).map(([k, x]) => [k, x === '—' ? '' : x]));
    rows.forEach((r) => patch('meal', r.id, { ...ch, edited }));
    close(); onDone();
  };
  const sel = (k: string, label: string, o: string[]) => (
    <label>{label}<select aria-label={label} value={v[k] || ''} onChange={(e) => set(k, e.target.value)}><option value="">Don’t change</option>{o.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
  );
  return <>
    <button type="button" className="btn" disabled={!rows.length} onClick={() => setOpen(true)}>✏️ Edit {rows.length}</button>
    {open ? <Popup title={`✏️ Edit ${rows.length} meal${rows.length === 1 ? '' : 's'}`} onClose={close}>
      <p className="mu">Choose what to change. Everything else stays as it is.</p>
      <div className="bulk-grid">
        <label>📅 Date<input aria-label="📅 Date" type="date" value={v.date || ''} onChange={(e) => set('date', e.target.value)} /></label>
        {sel('meal', '🍽️ Meal time type', opts('meal'))}
        <label>🕒 Time<input aria-label="🕒 Time" type="time" value={v.time || ''} onChange={(e) => set('time', e.target.value)} /></label>
        {sel('source', '🍳 Homemade or outside?', opts('source'))}
        <label>👨‍🍳 Made by whom<input aria-label="👨‍🍳 Made by whom" list="bulk-meal-makers" value={v.madeBy || ''} placeholder="Don’t change" onChange={(e) => setMadeBy(e.target.value)} /></label>
        <datalist id="bulk-meal-makers">{makers.map((m) => <option key={m} value={m} />)}</datalist>
      </div>
      <div className="modal-act">
        <button type="button" className="fclear" onClick={close}>Cancel</button>
        <button type="button" className="btn" disabled={!changed} onClick={save}>{changed ? `Change ${rows.length} meal${rows.length === 1 ? '' : 's'}` : 'Pick something to change'}</button>
      </div>
    </Popup> : null}
  </>;
}
