'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { C } from '@/lib/config';
import { flatOptions, SearchPick } from './Crud';

/**
 * ✏️ Set one field on every ticked row at once (bulk): pick the field, then its value. Pick lists offer their choices;
 * a sector / road / organization picks one; Yes / No for a tick box; Tags adds a tag; anything else takes typed text.
 */
export function BulkSet({ k, rows, onDone }: { k: string; rows: any[]; onDone?: () => void }) {
  const { list, patch } = useStore();
  const [n, setN] = useState('');
  const [v, setV] = useState('');
  // (a hidden ref like ↳ Part of can still be set here)
  const fields = C[k].f.filter((f) => !['file', 'checklist', 'links'].includes(f.t || 'text') && (!f.noShow || f.t === 'ref') && !f.derive && f.n !== 'notes' && !f.n.startsWith('__'));
  const f = fields.find((x) => x.n === n);
  const choices: [string, string][] | null = !f ? null
    : f.t === 'select' || f.t === 'multi' ? flatOptions(f.opts ? f.opts(list) : f.o || []).map((o) => [o.v, o.l])
    // a row can't be part of itself, so a ticked row isn't offered as the parent
    : f.t === 'ref' ? list(f.ref!).filter((r: any) => !(f.n === 'parent' && f.ref === k && rows.some((x) => String(x.id) === String(r.id)))).map((r: any) => [String(r.id), String(f.rl ? f.rl(r) : r.name || r.title || r.id)] as [string, string]).concat(typeof f.refExtra === "function" ? f.refExtra(list) : f.refExtra || []) // (and its extra choices, e.g. 💼 jobs beside businesses)
    : f.t === 'checkbox' ? [['1', 'Yes'], ['', 'No']] : null;
  // 💡 a typed field (brand / operator, city, lines, tags…): what's already used, offered as you type (a new one can be typed)
  const suggest: string[] = !f || choices ? [] : [...new Set([
    ...((Array.isArray(f.o) ? f.o : []) as any[]).filter((o) => typeof o === 'string'),
    ...((f.from || []) as [string, string][]).flatMap(([lk, ln]) => list(lk).flatMap((r: any) => ([] as any[]).concat(r?.[ln] ?? []))),
    ...list(k).flatMap((r: any) => ([] as any[]).concat(r?.[f.n] ?? [])),
  ].map((x) => String(x ?? '').trim()).filter((x) => x && x !== '[object Object]'))].sort((a, b) => a.localeCompare(b));
  const apply = () => {
    if (!f) return;
    const edited = new Date().toISOString();
    rows.forEach((r) => {
      const value = f.t === 'checkbox' ? v === '1' : f.t === 'number' ? (v === '' ? '' : +v)
        : f.t === 'tags' ? [...new Set([...([] as any[]).concat(r[f.n] || []), v.trim().replace(/^#+/, '')].filter(Boolean))]
        : (f.t === 'ref' && f.many) || f.t === 'multi' || f.t === 'chips' ? (v ? [v] : []) : v;
      patch(k, r.id, { [f.n]: value, edited });
    });
    setN(''); setV(''); onDone?.();
  };
  return (
    <span className="bulkset">
      <select aria-label="Field to set" value={n} onChange={(e) => { setN(e.target.value); setV(''); }} style={{ width: 'auto' }}>
        <option value="">✏️ Set a field…</option>
        {fields.map((x) => <option key={x.n} value={x.n}>{x.ic} {x.l}</option>)}
      </select>
      {f ? (choices
        // 🔎 the choices in a searchable dropdown: type to find one (a long list of sectors, brands…)
        ? <span className="bulkset-pick"><SearchPick opts={choices.filter(([c]) => c !== '').map(([c, l]) => ({ v: c, l }))} value={v} onPick={setV} none={f.t === 'checkbox' ? 'No' : '— (clear)'} label={`New ${f.l}`} /></span>
        : <input aria-label={`New ${f.l}`} list={suggest.length ? `bulk-${k}-${f.n}` : undefined} value={v} onChange={(e) => setV(e.target.value)} placeholder={f.t === 'tags' ? 'Tag to add' : `New ${f.l.toLowerCase()} (empty clears)`} type={f.t === 'number' ? 'number' : f.t === 'time' ? 'time' : f.t === 'date' ? 'date' : 'text'} style={{ width: 180 }} />) : null}
      {f && suggest.length ? <datalist id={`bulk-${k}-${f.n}`}>{suggest.map((x) => <option key={x} value={x} />)}</datalist> : null}
      {f ? <button type="button" className="fclear" disabled={f.t === 'tags' && !v.trim()} onClick={apply}>Set on {rows.length.toLocaleString('en-IN')}</button> : null}
    </span>
  );
}
