'use client';
import { FormEvent, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { bizCatList, bizIds, C, fmtWater } from '@/lib/config';
import { findInList, linkName } from './Crud';
import { linkDetails } from './pages/lists';
import { FIN_CATS_KEY, PROD_CATS_KEY, prodCatNames } from '@/lib/categories';
import { guessArea, guessSubjects } from '@/lib/guessarea';
import { nameOf } from '@/lib/search';
import { similarTo } from '@/lib/similar';
import { guessCategory } from '@/lib/guesscat';
import { Capture, CaptureKind, parseCapture, timeEntry, waterMl } from '@/lib/capture';
import { fmtDate, fmtMins, money, today } from '@/lib/util';
import { RUN_KEY, startTimerFor } from './pages/timer';

const KINDS: [CaptureKind, string][] = [['todo', '✅ Task'], ['exp', '💸 Expense'], ['inc', '💰 Money in'], ['note', '📝 Note'], ['idea', '💡 Idea'], ['con', '👤 Contact'], ['tt', '⏱️ Time'], ['bk', '📖 Book'], ['mv', '🎬 Movie'], ['wser', '📺 Web series'], ['mus', '🎵 Music'], ['dcm', '📽️ Documentary'], ['crs', '🎓 Course'], ['video', '▶️ Video'], ['word', '🔤 Word'], ['ven', '🏪 Vendor'], ['water', '💧 Water'], ['pod', '🎙️ Podcast'], ['blog', '📰 Blog']];
const OPEN: Record<CaptureKind, [string, string, string]> = { todo: ['Todo', 'todo', 'x'], exp: ['Expenses', 'fin', 'exp'], inc: ['Money In', 'fin', 'inc'], note: ['Notes', 'notes', 'x'], idea: ['Ideas', 'lists', 'idea'], con: ['Contacts', 'rel', 'contacts'], tt: ['Time Logger', 'timer', 'x'], bk: ['Books', 'study', 'bk'], mv: ['Movies', 'study', 'mv'], wser: ['Web series', 'study', 'wser'], mus: ['Music', 'study', 'mus'], dcm: ['Documentaries', 'study', 'dcm'], crs: ['Courses', 'study', 'crs'], video: ['Videos', 'study', 'video'], word: ['Words', 'study', 'word'], ven: ['Vendors', 'lists', 'ven'], water: ['Water', 'diet', 'x'], pod: ['Podcasts', 'study', 'pod'], blog: ['Blogs', 'study', 'blog'] };
const RESOURCE = (k: CaptureKind) => ['bk', 'mv', 'wser', 'mus', 'dcm', 'crs', 'video', 'pod', 'blog'].includes(k);
/** A title and a link from what was typed; "https://…" alone has no title yet. */
const titleAndLink = (raw: string) => { const url = raw.match(/https?:\/\/\S+/i)?.[0] || ''; return { title: raw.replace(url, ' ').replace(/\s+/g, ' ').trim(), url }; };
const NONE: any[] = [];
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));

/** ⚡ One box to jot anything down: it works out where it belongs and shows that before saving. Opens with Q, or the button. */
export function QuickCapture({ go }: { go: (tab: string, sub: string) => void }) {
  const { S, list, add, patch, setKey } = useStore();
  const scope = useScope();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<CaptureKind | null>(null);
  const [saved, setSaved] = useState<CaptureKind | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const openNow = useRef(false);
  openNow.current = open;
  // opened from the middle of something (a word's details sheet): you go back to it, cursor and all, on closing
  const was = useRef<{ el: HTMLElement | null; range: Range | null }>({ el: null, range: null });
  const openUp = () => {
    const sel = window.getSelection();
    const a = document.activeElement as HTMLElement | null;
    was.current = { el: a && a !== document.body ? a : null, range: a?.isContentEditable && sel?.rangeCount ? sel.getRangeAt(0).cloneRange() : null };
    setOpen(true);
  };
  const openTime = () => {
    setText('');
    setKind('tt');
    setSaved(null);
    openUp();
  };
  const closed = useRef(false);
  useEffect(() => {
    if (open) { closed.current = true; return; }
    if (!closed.current) return;
    closed.current = false;
    const { el, range } = was.current;
    if (el?.isConnected) { el.focus(); if (range) { const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range); } }
  }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      const typing = a?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(a?.tagName || '');
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !document.querySelector('.modal-bg')) {
        if (e.key.toLowerCase() === 'q') { e.preventDefault(); openUp(); }
        else if (e.key.toLowerCase() === 't') { e.preventDefault(); openTime(); }
      }
      // Esc closes this only, not the sheet or form it was opened over
      else if (e.key === 'Escape' && openNow.current) { e.stopImmediatePropagation(); setOpen(false); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  useEffect(() => { if (open) { setSaved(null); box.current?.focus(); } }, [open]);
  // 🧩 sent from the browser extension (or any link): /?capture=<text>&kind=<type>&popup=1 opens this, filled in;
  // in the extension's small window, saving or closing closes the window too
  const popup = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const got = q.get('capture');
    if (got === null) return;
    popup.current = q.get('popup') === '1';
    const want = q.get('kind') as CaptureKind | null;
    setText(got);
    // a page or link of no particular kind, sent from the browser: something to read
    const hinted = want && KINDS.some(([v]) => v === want) ? want : /https?:\/\//i.test(got) && parseCapture(got, today()).kind === 'todo' ? 'blog' : null;
    if (hinted) setKind(hinted);
    openUp();
    ['capture', 'kind', 'popup'].forEach((n) => q.delete(n));
    const rest = q.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const shut = () => { setOpen(false); if (popup.current) setTimeout(() => window.close(), 900); };
  // saving closes the box; a note says where it went, then goes
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(null), 5000); return () => clearTimeout(t); }, [saved]);

  const p: Capture = parseCapture(text, today());
  const k = kind || p.kind;
  // 💧 how much water, also when the type was switched to Water by hand (a plain number is ml)
  const ml = p.kind === 'water' ? p.ml : k === 'water' ? waterMl(text) || Math.round(+(text.match(/(\d+(?:\.\d+)?)/)?.[1] || 0)) : 0;
  const work = scope === 'work';
  const dupe = k === 'con' && p.phone ? list('con').find((c: any) => String(c.phone || '').replace(/\D/g, '').slice(-10) === p.phone) : null;
  const wordIs = p.raw.trim();
  // names kept exactly as typed, and only one of each
  const named = k === 'word' || k === 'ven';
  const nameDupe = named && wordIs ? list(k).some((w: any) => String((k === 'word' ? w.word : w.name) || '').trim().toLowerCase() === wordIs.toLowerCase()) : false;
  const problem = !text.trim() ? '' : k === 'water' ? (ml > 0 ? '' : 'Add how much, e.g. 500 ml, 1 L or 2 glasses.') : named ? (!wordIs ? `Add a ${k === 'word' ? 'word' : 'name'}.` : nameDupe ? `“${wordIs}” is already in ${OPEN[k][0]}.` : '') : (k === 'exp' || k === 'inc') && !p.amt ? 'Add an amount, e.g. 499.' : k === 'con' && !p.text ? 'Add a name.' : dupe ? `${dupe.name} already has this number.` : RESOURCE(k) ? (p.raw ? '' : 'Add a title or a link.') : !p.text && k !== 'inc' ? 'Add a few words.' : k === 'tt' && !p.mins && p.date !== today() ? 'Add how long, e.g. 45 min.' : '';

  // 🔎 already saved and looking alike, so it isn't added twice. Money and time entries repeat by nature, so they aren't checked.
  const listKey = ({ exp: '', inc: '', tt: '', water: '' } as Record<string, string>)[k] ?? k;
  const typed = useDeferredValue(RESOURCE(k) || named ? titleAndLink(p.raw).title : p.text);
  const rowsHere = listKey ? list(listKey) : NONE;
  const alike = useMemo(() => similarTo(typed, rowsHere, (r: any) => nameOf(listKey, r)), [typed, rowsHere, listKey]);
  const showAlike = (r: any) => { go(OPEN[k][1], OPEN[k][2]); findInList(listKey, nameOf(listKey, r)); setOpen(false); };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || problem) return;
    const id = Date.now(), created = new Date().toISOString();
    const share = work ? 'Work' : 'Personal';
    if (k === 'exp') {
      const cats = work ? bizCatList(list, []) : list(FIN_CATS_KEY);
      const past = list('exp').filter((expense: any) => (expense.share === 'Work') === work && !bizIds(expense).length);
      add('exp', { id, created, share, desc: p.text, date: p.date, time: '', cat: guessCategory(p.text, cats, past), qty: '1', unit: p.amt, amt: p.amt, pay: p.pay, merch: p.merch });
    } else if (k === 'inc') add('inc', { id, created, share, date: p.date, type: p.text || '', amt: p.amt, pay: p.pay, notes: p.merch ? `From ${p.merch}` : '' });
    else if (k === 'todo') add('todo', { id, created, text: p.text, status: 'Not started', ...(p.dated ? { due: p.date } : {}), ...(p.time ? { dueT: p.time } : {}), ...(work ? { cat: 'Work' } : {}) });
    else if (k === 'note') add('note', { id, created, title: p.text.length <= 60 ? p.text : '', html: p.text.length <= 60 ? '' : `<p>${esc(p.text)}</p>`, folder: '', tags: [], pin: false, share, biz: [] });
    else if (k === 'word') add('word', { id, created, word: wordIs, status: 'Not started', area: guessArea(wordIs, prodCatNames(list(PROD_CATS_KEY)), list('word')), subj: guessSubjects(wordIs, list('wsub').map((x: any) => String(x.name || '')), list('word')) });
    else if (k === 'ven') add('ven', { id, created, share, name: wordIs, vcat: '', web: '', phone: '', addr: '', notes: '', logo: null });
    else if (k === 'water') { const n = new Date(); add('water', { id, created, date: p.date, time: `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`, ml }); }
    else if (k === 'idea') add('idea', { id, created, date: p.date, title: p.text, status: 'New' });
    else if (RESOURCE(k)) {
      const { title, url } = titleAndLink(p.raw);
      // each list starts at its own first status (To read, Want to take…)
      const status = (C[k].f.find((f) => f.n === 'status')?.o as string[] | undefined)?.[0];
      const hasLink = C[k].f.some((f) => f.n === 'url');
      add(k, { id, created, title: title || (url ? linkName(url) : ''), ...(status ? { status } : {}), ...(hasLink && url ? { url } : {}) });
      // a link fills in the rest (its cover first of all), as pasting it into the form does; what was typed stays
      if (url) linkDetails(k, url).then((d) => {
        const known = new Set(C[k].f.map((f) => f.n));
        patch(k, id, {
          ...(!title && d.title ? { title: d.title } : {}),
          ...(d.image && known.has('photo') ? { photo: { id: `${k}-${id}-photo`, name: linkName(d.image), type: 'link', url: d.image } } : {}),
          ...Object.fromEntries((['artist', 'album', 'dur', 'lang', 'creator', 'plat'] as const).filter((n) => d[n] && known.has(n)).map((n) => [n, d[n]])),
        });
      }).catch(() => {});
    } else if (k === 'tt') {
      const cat = work ? 'Work' : 'Other';
      if (p.mins) { const n = new Date(); add('tt', { id, created, cat, ...timeEntry(p, today(), n.getHours() * 60 + n.getMinutes()) }); }
      // no length given: the timer starts now (one already running is stopped and saved first)
      else startTimerFor(p.text, cat, '', S[RUN_KEY], add, setKey);
    }
    else add('con', { id, created, name: p.text, cc: '+91', phone: p.phone, side: work ? 'Professional' : 'Personal', close: 'Not so close', langs: ['Hindi', 'English'] });
    setSaved(k); setText(''); setKind(null); shut();
  };

  const bits = k === 'exp' || k === 'inc'
    ? [p.amt ? money(p.amt) : '', p.text, p.merch && p.merch !== p.text ? `${k === 'exp' ? 'to' : 'from'} ${p.merch}` : '', fmtDate(p.date), p.pay]
    : k === 'todo' ? [p.text, p.dated ? `Due ${fmtDate(p.date)}` : '', p.time] : k === 'con' ? [p.text, p.phone ? `+91 ${p.phone}` : 'no number']
    : RESOURCE(k) || named ? [p.raw]
    : k === 'water' ? [ml ? `💧 ${fmtWater(ml)}` : '', fmtDate(p.date)]
    : k === 'tt' ? (p.mins ? [p.text, fmtMins(p.mins), fmtDate(p.date), p.from && `${p.from} – ${p.to}`] : [`▶ Start the timer on ${p.text || '…'}`]) : [p.text];

  return (
    <>
      <button type="button" className="qc-fab" title="Quick capture (Q) · Time Logger (T)" aria-label="Quick capture" aria-keyshortcuts="Q T" onMouseDown={(e) => e.preventDefault()} onClick={openUp}>⚡</button>
      {open ? (
        <div className="modal-bg qc-bg" onClick={() => setOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Quick capture" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={save} className="qc">
              <input ref={box} value={text} onChange={(e) => setText(e.target.value)} placeholder="paid airtel 499 · call Rahul tomorrow at 5pm · gym 45 min · paste a video link · idea: …" aria-label="What do you want to capture?" autoComplete="off" />
              {text.trim() ? (
                <>
                  <div className="qc-kinds" role="radiogroup" aria-label="Save as">
                    {KINDS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={k === v} className={k === v ? 'on' : ''} onClick={() => setKind(v)}>{l}</button>)}
                  </div>
                  <p className="qc-sum">{bits.filter(Boolean).join(' · ')}</p>
                  {problem ? <p role="alert" className="qc-err">{problem}</p> : null}
                  {alike.length ? (
                    <div className="qc-alike">
                      <small className="mu">Already in {OPEN[k][0]}:</small>
                      {alike.map((r: any) => <button key={r.id} type="button" title="Show it" onClick={() => showAlike(r)}>{nameOf(listKey, r)}{r.arch ? ' (archived)' : ''}</button>)}
                    </div>
                  ) : null}
                </>
              ) : k === 'tt' ? <p className="mu qc-sum">Type what you’re doing. Add a duration to log time already spent; without one, Save starts the timer.</p>
                : <p className="mu qc-sum">Type anything, then press Enter. Start with note:, idea:, book:, movie:, web series:, music:, documentary:, course:, video:, blog:, word:, vendor: or track: to choose where it goes. track: gym starts the timer.</p>}
              <div className="modal-act">
                <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { setOpen(false); if (popup.current) window.close(); }}>Close</button>
                <button className="btn" disabled={!text.trim() || !!problem}>Save</button>
              </div>
            </form>
          </div>
        </div>
      ) : saved ? (
        <div role="status" className="paste-toast qc-toast">✓ Saved to {OPEN[saved][0]}. <button type="button" className="fclear" onClick={() => { go(OPEN[saved][1], OPEN[saved][2]); setSaved(null); }}>Open</button></div>
      ) : null}
    </>
  );
}
