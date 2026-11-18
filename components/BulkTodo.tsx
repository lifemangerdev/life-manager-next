'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { delegName } from '@/lib/config';
import { PROD_CATS_KEY, prodCatNames } from '@/lib/categories';
import { Popup } from './ui';

const CLEAR = '-';
/** The changes to save: what's left on "Don't change" is skipped, and "Clear" empties it. */
export function todoBulkChanges(v: Record<string, string>) {
  const out: Record<string, any> = {};
  const set = (k: string) => { if (v[k]) out[k] = v[k] === CLEAR ? '' : v[k]; };
  ['plc', 'cat', 'deleg', 'due'].forEach(set);
  if (out.due === '') out.dueT = ''; // no date: its time goes too
  if (out.cat !== undefined && out.cat !== 'Work') { out.work = ''; out.wcat = ''; }
  (['important', 'urgent'] as const).forEach((k) => { if (v[k]) out[k] = v[k] === 'Yes'; });
  return out;
}

/** ✏️ Change the ticked tasks together. */
export function BulkTodo({ rows, onDone }: { rows: any[]; onDone: (after: any[]) => void }) {
  const { list, patch } = useStore();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const ch = todoBulkChanges(v), n = Object.keys(ch).length;
  const set = (k: string, x: string) => setV((o) => ({ ...o, [k]: x }));
  const save = () => {
    const edited = new Date().toISOString();
    rows.forEach((r) => patch('todo', r.id, { ...ch, edited }));
    onDone(rows.map((r) => ({ ...r, ...ch, edited })));
    setOpen(false); setV({});
  };
  const select = (k: string, l: string, o: [string, string][], clear = true) => (
    <label key={k}>{l}
      <select value={v[k] || ''} onChange={(e) => set(k, e.target.value)}>
        <option value="">Don’t change</option>
        {o.map(([x, t]) => <option key={x} value={x}>{t}</option>)}
        {clear ? <option value={CLEAR}>Clear</option> : null}
      </select>
    </label>
  );
  const yesNo: [string, string][] = [['Yes', 'Yes'], ['No', 'No']];
  const people: [string, string][] = [...list('con').map((c: any) => String(c.id)), ...list('ven').map((x: any) => `ven:${x.id}`), ...list('sw').map((x: any) => `sw:${x.id}`), ...list('bud').filter((x: any) => !x.arch && x.kind !== 'Service').map((x: any) => `bud:${x.id}`)].map((id) => [id, delegName(list, id)] as [string, string]).filter(([, t]) => t).sort((a, b) => a[1].localeCompare(b[1]));
  return (
    <>
      <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(true)}>✏️ Edit {rows.length}</button>
      {open ? (
        <Popup title={`✏️ Edit ${rows.length} task${rows.length === 1 ? '' : 's'}`} onClose={() => setOpen(false)}>
          <div className="bulk-grid">
            {select('plc', '📍 Place', list('plc').map((p: any) => [String(p.id), p.title] as [string, string]))}
            <label>🎯 Target date / deadline
              <input type="date" value={v.due && v.due !== CLEAR ? v.due : ''} disabled={v.due === CLEAR} onChange={(e) => set('due', e.target.value)} />
              <span className="fcheck mini"><input type="checkbox" checked={v.due === CLEAR} onChange={(e) => set('due', e.target.checked ? CLEAR : '')} /> Clear the due date</span>
            </label>
            {select('cat', '🏷️ Category', prodCatNames(list(PROD_CATS_KEY)).map((c) => [c, c] as [string, string]))}
            {select('deleg', '🤝 Delegate to', people)}
            {select('important', '📌 Important', yesNo, false)}
            {select('urgent', '🚨 Urgent', yesNo, false)}
          </div>
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn" disabled={!n} onClick={save}>{n ? `Change ${rows.length} task${rows.length === 1 ? '' : 's'}` : 'Pick something to change'}</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}
