'use client';
import { useState } from 'react';
import { C, VEN_FROM_OPTS } from '@/lib/config';
import { incomeBulkChanges, INCOME_CLEAR } from '@/lib/bulkIncome';
import { useStore } from '@/lib/store';
import { SearchPick } from './Crud';
import { Popup } from './ui';

export function BulkIncome({ rows, onDone }: { rows: any[]; onDone: (pairs: [any, any][]) => void }) {
  const { list, patch } = useStore();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const editable = rows.filter((row) => row.sourceExpense == null);
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const changed = Object.values(values).some(Boolean);
  const close = () => { setOpen(false); setValues({}); };
  const select = (key: string, label: string, options: [string, string][], clear = false) => <label>{label}
    <select aria-label={label} value={values[key] || ''} onChange={(e) => set(key, e.target.value)}>
      <option value="">Don’t change</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      {clear ? <option value={INCOME_CLEAR}>Clear</option> : null}
    </select>
  </label>;
  const choices = (key: string): [string, string][] => (C.inc.f.find((f) => f.n === key)?.o || []).map((v) => [v, v]);
  const save = () => {
    const edited = new Date().toISOString();
    const pairs: [any, any][] = editable.map((row) => [row, { ...row, ...incomeBulkChanges(values, row), edited }]);
    pairs.forEach(([before, after]) => patch('inc', before.id, after));
    onDone(pairs); close();
  };
  return <>
    <button type="button" className="btn" disabled={!editable.length} onClick={() => setOpen(true)}>✏️ Edit {editable.length}</button>
    {open ? <Popup title={`✏️ Edit ${editable.length} Money In entries`} onClose={close}>
      <p className="mu">Choose the fields to change. Other values stay as they are.</p>
      <div className="bulk-grid">
        {select('share', '👥 Related to', choices('share'))}
        <label>📅 Date<input aria-label="📅 Date" type="date" value={values.date || ''} onChange={(e) => set('date', e.target.value)} /></label>
        {select('type', '🧩 Type', choices('type'))}
        {select('pay', '💳 Payment method', choices('pay'))}
        {values.pay !== 'Cash' ? select('bank', '🏦 Bank account', list('bank').map((b: any) => [String(b.id), `${b.bank || 'Bank'}${b.acc ? ' ••' + String(b.acc).slice(-4) : ''}`]), true) : <p className="mu">Cash entries have no bank account.</p>}
        <label>👤 Received from<SearchPick label="👤 Received from" none="Don’t change" value={values.con || ''} onPick={(value) => set('con', value)} opts={[{ v: INCOME_CLEAR, l: 'Clear' }, ...list('con').map((c: any) => ({ v: String(c.id), l: c.name || 'Contact' })), ...VEN_FROM_OPTS(list).map(([v, l]) => ({ v, l }))]} /></label>
      </div>
      <div className="modal-act">
        <button type="button" className="fclear" onClick={close}>Cancel</button>
        <button type="button" className="btn" disabled={!changed || !editable.length} onClick={save}>{changed ? `Change ${editable.length} entries` : 'Pick something to change'}</button>
      </div>
    </Popup> : null}
  </>;
}
