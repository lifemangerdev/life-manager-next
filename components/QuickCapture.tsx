'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { BIZ_CATS_KEY } from '@/lib/config';
import { FIN_CATS_KEY } from '@/lib/categories';
import { guessCategory } from '@/lib/guesscat';
import { Capture, CaptureKind, parseCapture } from '@/lib/capture';
import { fmtDate, money, today } from '@/lib/util';

const KINDS: [CaptureKind, string][] = [['todo', '✅ Task'], ['exp', '💸 Expense'], ['inc', '💰 Money in'], ['note', '📝 Note'], ['idea', '💡 Idea'], ['con', '👤 Contact']];
const OPEN: Record<CaptureKind, [string, string, string]> = { todo: ['Todo', 'todo', 'x'], exp: ['Expenses', 'fin', 'exp'], inc: ['Money In', 'fin', 'inc'], note: ['Notes', 'notes', 'x'], idea: ['Ideas', 'lists', 'idea'], con: ['Contacts', 'rel', 'contacts'] };
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));

/** ⚡ One box to jot anything down: it works out where it belongs and shows that before saving. Opens with Q, or the button. */
export function QuickCapture({ go }: { go: (tab: string, sub: string) => void }) {
  const { list, add } = useStore();
  const scope = useScope();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<CaptureKind | null>(null);
  const [saved, setSaved] = useState<CaptureKind | null>(null);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      const typing = a?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(a?.tagName || '');
      if (e.key.toLowerCase() === 'q' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('.modal-bg')) { e.preventDefault(); setOpen(true); }
      else if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (open) { setSaved(null); box.current?.focus(); } }, [open]);

  const p: Capture = parseCapture(text, today());
  const k = kind || p.kind;
  const work = scope === 'work';
  const dupe = k === 'con' && p.phone ? list('con').find((c: any) => String(c.phone || '').replace(/\D/g, '').slice(-10) === p.phone) : null;
  const problem = !text.trim() ? '' : (k === 'exp' || k === 'inc') && !p.amt ? 'Add an amount, e.g. 499.' : k === 'con' && !p.text ? 'Add a name.' : dupe ? `${dupe.name} already has this number.` : !p.text && k !== 'inc' ? 'Add a few words.' : '';

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || problem) return;
    const id = Date.now(), created = new Date().toISOString();
    const share = work ? 'Work' : 'Personal';
    if (k === 'exp') {
      const cats = work ? list(BIZ_CATS_KEY) : list(FIN_CATS_KEY);
      add('exp', { id, created, share, desc: p.text, date: p.date, time: '', cat: guessCategory(p.text, cats, list('exp')), qty: '1', unit: p.amt, amt: p.amt, pay: p.pay, merch: p.merch });
    } else if (k === 'inc') add('inc', { id, created, share, date: p.date, type: p.text || '', amt: p.amt, pay: p.pay, notes: p.merch ? `From ${p.merch}` : '' });
    else if (k === 'todo') add('todo', { id, created, text: p.text, status: 'Not started', ...(p.dated ? { due: p.date } : {}), ...(p.time ? { dueT: p.time } : {}), ...(work ? { cat: 'Work' } : {}) });
    else if (k === 'note') add('note', { id, created, title: p.text.length <= 60 ? p.text : '', html: p.text.length <= 60 ? '' : `<p>${esc(p.text)}</p>`, folder: '', tags: [], pin: false, share, biz: [] });
    else if (k === 'idea') add('idea', { id, created, date: p.date, title: p.text, status: 'New' });
    else add('con', { id, created, name: p.text, cc: '+91', phone: p.phone, side: work ? 'Professional' : 'Personal', close: 'Not so close', langs: ['Hindi', 'English'] });
    setSaved(k); setText(''); setKind(null); box.current?.focus();
  };

  const bits = k === 'exp' || k === 'inc'
    ? [p.amt ? money(p.amt) : '', p.text, p.merch && p.merch !== p.text ? `${k === 'exp' ? 'to' : 'from'} ${p.merch}` : '', fmtDate(p.date), p.pay]
    : k === 'todo' ? [p.text, p.dated ? `Due ${fmtDate(p.date)}` : '', p.time] : k === 'con' ? [p.text, p.phone ? `+91 ${p.phone}` : 'no number'] : [p.text];

  return (
    <>
      <button type="button" className="qc-fab" title="Quick capture (Q)" aria-label="Quick capture" onClick={() => setOpen(true)}>⚡</button>
      {open ? (
        <div className="modal-bg qc-bg" onClick={() => setOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Quick capture" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={save} className="qc">
              <input ref={box} value={text} onChange={(e) => { setText(e.target.value); setSaved(null); }} placeholder="paid airtel 499 · call Rahul tomorrow at 5pm · idea: …" aria-label="What do you want to capture?" autoComplete="off" />
              {text.trim() ? (
                <>
                  <div className="qc-kinds" role="radiogroup" aria-label="Save as">
                    {KINDS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={k === v} className={k === v ? 'on' : ''} onClick={() => setKind(v)}>{l}</button>)}
                  </div>
                  <p className="qc-sum">{bits.filter(Boolean).join(' · ')}</p>
                  {problem ? <p role="alert" className="qc-err">{problem}</p> : null}
                </>
              ) : saved ? (
                <p role="status" className="qc-sum">✓ Saved to {OPEN[saved][0]}. <button type="button" className="fclear" onClick={() => { go(OPEN[saved][1], OPEN[saved][2]); setOpen(false); }}>Open</button></p>
              ) : <p className="mu qc-sum">Type anything, then press Enter. Start with note: or idea: to choose where it goes.</p>}
              <div className="modal-act">
                <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Close</button>
                <button className="btn" disabled={!text.trim() || !!problem}>Save</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
