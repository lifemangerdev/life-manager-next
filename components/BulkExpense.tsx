'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { bizCatList, bizIds, jobLabel } from '@/lib/config';
import { FIN_CATS_KEY } from '@/lib/categories';
import { SearchPick, workPickOptions } from './Crud';
import { Popup } from './ui';

/*
 * ✏️ Change the ticked expenses together: which business, date, category, product category, paid to, place and bank
 * account. Each starts on "Don't change"; "Clear" empties it.
 */
export const KEEP = '', CLEAR = '-';

/** The changes to save: fields left on "Don't change" are skipped. */
export function expenseBulkChanges(v: Record<string, string>, budgets: any[] = []) {
  const out: Record<string, any> = {};
  const t = (k: string) => String(v[k] ?? '').trim();
  if (v.desc === CLEAR) Object.assign(out, { desc: '', bud: '' });
  else if (t('desc')) {
    const desc = t('desc');
    const budget = budgets.find((b) => String(b.name || '').trim().toLocaleLowerCase() === desc.toLocaleLowerCase());
    Object.assign(out, { desc, bud: budget ? String(budget.id) : '' });
    if (budget) out.cat = budget.cat || '';
  }
  // 🏢 a business makes them Work; Clear makes them personal again
  if (t('biz') === CLEAR) Object.assign(out, { share: 'Personal', biz: '' });
  else if (t('biz')) Object.assign(out, { share: 'Work', biz: t('biz') });
  if (t('date')) out.date = t('date');
  if (t('cat')) out.cat = t('cat') === CLEAR ? '' : t('sub') ? `${t('cat')} › ${t('sub')}` : t('cat');
  if (t('pcatg')) out.pcatg = t('pcatg') === CLEAR ? [] : t('pcatg').split(',').map((x) => x.trim()).filter((x, i, a) => x && a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
  if (t('merch')) out.merch = t('merch') === CLEAR ? '' : t('merch');
  if (t('plc')) out.plc = t('plc') === CLEAR ? '' : t('plc');
  if (t('bank')) out.bank = t('bank') === CLEAR ? '' : t('bank');
  return out;
}

export function BulkExpense({ rows, onDone }: { rows: any[]; onDone: (pairs: [any, any][]) => void }) {
  const { list, patch } = useStore();
  const [open, setOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [nameHighlight, setNameHighlight] = useState(0);
  const [v, setV] = useState<Record<string, string>>({});
  const set = (k: string, x: string) => setV((o) => ({ ...o, [k]: x, ...(k === 'cat' ? { sub: '' } : {}) }));
  // the categories they use: business ones for work, personal otherwise (both when mixed, or when a business is picked)
  const work = rows.some((r) => r.share === 'Work') || (!!v.biz && v.biz !== CLEAR), personal = rows.some((r) => r.share !== 'Work') && !(v.biz && v.biz !== CLEAR);
  const scopes = v.biz && v.biz !== CLEAR ? [v.biz] : [...new Set(rows.flatMap((r) => bizIds(r)))];
  const cats = [...(work ? bizCatList(list, scopes) : []), ...(personal || v.biz === CLEAR ? list(FIN_CATS_KEY) : [])].filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i);
  const subs: string[] = cats.find((c: any) => c.name === v.cat)?.subs || [];
  const known = (k: string) => [...new Set(list('exp').flatMap((r: any) => [].concat(r[k] || []).map((x) => String(x).trim())).filter(Boolean))].sort();
  const nameChoices = (() => {
    const choices = new Map<string, { name: string; kind: string; hint?: string }>();
    list('bud').forEach((b: any) => {
      const name = String(b.name || '').trim();
      if (name) choices.set(name.toLocaleLowerCase(), { name, kind: '🎯 Budget item', hint: b.cat || '' });
    });
    known('desc').forEach((name) => {
      const key = name.toLocaleLowerCase();
      if (!choices.has(key)) choices.set(key, { name, kind: '🧾 Past expense' });
    });
    const q = String(v.desc === CLEAR ? '' : v.desc || '').trim().toLocaleLowerCase();
    return [...choices.values()].filter((x) => !q || x.name.toLocaleLowerCase().includes(q)).slice(0, 100);
  })();
  const ch = expenseBulkChanges(v, list('bud')), n = Object.keys(ch).length;
  const save = () => {
    const now = new Date().toISOString();
    const pairs = rows.map((r) => [r, { ...r, ...ch, edited: now }] as [any, any]);
    pairs.forEach(([r]) => patch('exp', r.id, { ...ch, edited: now }));
    onDone(pairs);
    setOpen(false); setV({});
  };
  const pick = (k: string, l: string, o: [string, string][], clear: string | false = 'Clear') => (
    <label key={k}>{l}
      <select value={v[k] || ''} onChange={(e) => set(k, e.target.value)}>
        <option value="">Don’t change</option>
        {o.map(([x, lab]) => <option key={x} value={x}>{lab}</option>)}
        {clear ? <option value={CLEAR}>{clear}</option> : null}
      </select>
    </label>
  );
  const text = (k: string, l: string, ph: string) => (
    <label key={k}>{l}
      <input value={v[k] === CLEAR ? '' : v[k] || ''} list={`bulkx-${k}`} placeholder={ph} onChange={(e) => set(k, e.target.value)} autoComplete="off" />
      <datalist id={`bulkx-${k}`}>{known(k).map((x) => <option key={x} value={x} />)}</datalist>
      <button type="button" className="fclear" style={{ marginTop: 4 }} onClick={() => set(k, v[k] === CLEAR ? '' : CLEAR)}>{v[k] === CLEAR ? '↺ Don’t clear' : 'Clear'}</button>
    </label>
  );
  return (
    <>
      <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(true)}>✏️ Edit {rows.length}</button>
      {open ? (
        <Popup title={`✏️ Edit ${rows.length} expense${rows.length === 1 ? '' : 's'}`} onClose={() => setOpen(false)}>
          <div className="bulk-grid">
            <label>🏢 Which business or job
              <SearchPick label="Which business or job" value={v.biz || ''} onPick={(id) => set('biz', id)} none="Don’t change" showSelectedLogo
                opts={[...workPickOptions(list, [
                  ...list('biz').map((b): [string, string] => [String(b.id), b.name || 'Business']),
                  ...list('wk').map((j): [string, string] => [`wk:${j.id}`, jobLabel(j)]),
                ]), { v: CLEAR, l: '👤 None (personal)' }]} />
            </label>
            <label>📅 Date<input type="date" value={v.date || ''} onChange={(e) => set('date', e.target.value)} /></label>
            <label>✏️ Expense name / budget link
              <div className="sug" style={{ position: 'relative' }}>
                <input value={v.desc === CLEAR ? '' : v.desc || ''} placeholder="Search budgets or type a name" autoComplete="off" role="combobox" aria-expanded={nameOpen && nameChoices.length > 0} aria-controls="bulk-expense-name-options" aria-autocomplete="list"
                  onFocus={() => { setNameOpen(true); setNameHighlight(0); }}
                  onChange={(e) => { set('desc', e.target.value); setNameOpen(true); setNameHighlight(0); }}
                  onBlur={() => setTimeout(() => setNameOpen(false), 120)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && nameOpen && nameChoices.length) { e.preventDefault(); setNameHighlight((i) => Math.min(i + 1, nameChoices.length - 1)); }
                    else if (e.key === 'ArrowUp' && nameOpen && nameChoices.length) { e.preventDefault(); setNameHighlight((i) => Math.max(i - 1, 0)); }
                    else if (e.key === 'Enter' && nameOpen && nameChoices.length) { e.preventDefault(); set('desc', nameChoices[nameHighlight]?.name || nameChoices[0].name); setNameOpen(false); }
                    else if (e.key === 'Escape') setNameOpen(false);
                  }} />
                {nameOpen && nameChoices.length ? <ul id="bulk-expense-name-options" className="sug-list" role="listbox">
                  {nameChoices.map((choice, i) => <li key={choice.name} role="option" aria-selected={i === nameHighlight} className={i === nameHighlight ? 'on' : ''} onMouseEnter={() => setNameHighlight(i)} onMouseDown={(e) => { e.preventDefault(); set('desc', choice.name); setNameOpen(false); }}>
                    <span>{choice.name}</span><small>{choice.kind}{choice.hint ? ` · ${choice.hint}` : ''}</small>
                  </li>)}
                </ul> : null}
              </div>
              <small className="mu">An exact budget item name links the expenses and fills its category. Any other name stays unbudgeted.</small>
              <button type="button" className="fclear" style={{ marginTop: 4 }} onClick={() => set('desc', v.desc === CLEAR ? '' : CLEAR)}>{v.desc === CLEAR ? '↺ Don’t clear' : 'Clear name'}</button>
            </label>
            {pick('cat', '🏷️ Category', cats.map((c: any) => [c.name, `${c.icon ? c.icon + ' ' : ''}${c.name}`]))}
            {subs.length && v.cat !== CLEAR ? pick('sub', '🗂️ Sub-category', subs.map((s) => [s, s]), false) : null}
            {text('merch', '🏪 Paid to', 'Don’t change, or e.g. Amazon')}
            {pick('plc', '📍 Place', list('plc').map((p: any) => [String(p.id), p.title || 'Place']))}
            {pick('bank', '🏦 Bank account', list('bank').map((b: any) => [String(b.id), `${b.bank || 'Bank'}${b.acc ? ' ••' + String(b.acc).slice(-4) : ''}`]))}
          </div>
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn" disabled={!n} onClick={save}>{n ? `Change ${rows.length} expense${rows.length === 1 ? '' : 's'}` : 'Pick something to change'}</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}
