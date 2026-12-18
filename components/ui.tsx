'use client';
import { shortUrl } from '@/lib/links';
import { createContext, ReactNode, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { setTabInUrl, slugify, tabInUrl } from '@/lib/slug';
import { useScope } from '@/lib/scope';
import { useStore } from '@/lib/store';
import { BIZ_CATS_KEY, C, inScope, WORK_CATS_KEY } from '@/lib/config';
import { FIN_CATS_KEY, PROD_CATS_KEY, SUB_SEP, topCat } from '@/lib/categories';
import { withIcon } from '@/lib/chartIcons';
import { AnalyticsOrderSurface } from './AnalyticsOrder';

/**
 * Ctrl/⌘+V a copied photo into the photo picker you're working in. A page cover is eligible only after clicking its
 * cover area or controls; pasting elsewhere won't replace it. Text being pasted into a text box is left alone.
 */
export function usePastePhotos() {
  useEffect(() => {
    let coverTarget: HTMLInputElement | null = null;
    const takesImages = (i: HTMLInputElement) => !i.disabled && (!i.accept || /image/.test(i.accept));
    const shown = (i: HTMLElement) => !!i.offsetParent;
    const armCover = (e: PointerEvent) => {
      const cover = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-paste-cover]');
      coverTarget = cover?.querySelector<HTMLInputElement>('input[type=file]') || null;
    };
    const target = (): HTMLInputElement | null => {
      const act = document.activeElement as HTMLElement | null;
      // the nearest section around what you last clicked or typed in that has a photo picker
      for (let el = act && act !== document.body ? act : null; el && el !== document.body; el = el.parentElement) {
        const c = [...el.querySelectorAll<HTMLInputElement>('input[type=file]')].filter(takesImages);
        if (el.hasAttribute('data-paste-cover')) return coverTarget && c.includes(coverTarget) ? coverTarget : null;
        if (c.length) return c.find(shown) || c[0];
        if (el.matches('.modal, .lbp, [role=dialog]')) return null;
      }
      // nothing focused: the open pop-up's picker, or the only one on the page (hidden pickers behind buttons don't count)
      const modals = document.querySelectorAll('.modal');
      const scope: ParentNode = modals.length ? modals[modals.length - 1] : document;
      const c = [...scope.querySelectorAll<HTMLInputElement>('input[type=file]')].filter((i) => takesImages(i) && shown(i));
      return c.length === 1 ? c[0] : null;
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
      if (!files.length) return;
      const act = document.activeElement as HTMLElement | null;
      if (act?.isContentEditable) return;
      if (act && (act.tagName === 'TEXTAREA' || (act.tagName === 'INPUT' && (act as HTMLInputElement).type !== 'file')) && e.clipboardData?.getData('text/plain')) return;
      const input = target();
      if (!input) return;
      e.preventDefault();
      const dt = new DataTransfer();
      // name pasted screenshots like files, so they read well in attachments ("pasted-2026-10-25-1030.png")
      const now = new Date(), stamp = new Date(now.getTime() - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace('T', '-').replace(':', '');
      (input.multiple ? files : files.slice(0, 1)).forEach((f, i) => dt.items.add(new File([f], f.name && f.name !== 'image.png' ? f.name : `pasted-${stamp}${i ? '-' + i : ''}.${f.type.split('/')[1] || 'png'}`, { type: f.type })));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const t = document.createElement('div');
      t.className = 'paste-toast';
      t.textContent = `📋 ${dt.files.length > 1 ? dt.files.length + ' photos' : 'Photo'} pasted`;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 1800);
    };
    document.addEventListener('paste', onPaste);
    document.addEventListener('pointerdown', armCover, true);
    return () => { document.removeEventListener('paste', onPaste); document.removeEventListener('pointerdown', armCover, true); };
  }, []);
}

/** Ticked rows / cards / photos in a list, kept to the ids still on screen. */
export function useSelection(shownIds: (number | string)[]) {
  const [sel, setSel] = useState<Set<number | string>>(new Set());
  const ids = shownIds.filter((id) => sel.has(id));
  const has = (id: number | string) => sel.has(id);
  const toggle = (id: number | string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const all = () => setSel(new Set(shownIds));
  const clear = () => setSel(new Set());
  return { ids, has, toggle, all, clear, allOn: shownIds.length > 0 && ids.length === shownIds.length, some: ids.length > 0 };
}

/** Bar shown while items are ticked: how many, select all / clear, and delete them all after an "Are you sure?". */
export function SelBar({ n, total, noun, plural, onAll, onClear, onDelete, extra }: {
  n: number; total: number; noun: string; plural?: string; onAll: () => void; onClear: () => void; onDelete: () => void;
  extra?: ReactNode; // more bulk actions, before Delete (e.g. contacts' ✏️ Edit)
}) {
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!ask) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setAsk(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ask]);
  if (!n) return null;
  const many = plural || noun + 's';
  return (
    <div className="selbar" role="region" aria-label="Selected items">
      <b>{n} {n === 1 ? noun : many} selected</b>
      {n < total ? <button type="button" className="fclear" onClick={onAll}>Select all {total}</button> : null}
      <button type="button" className="fclear" onClick={onClear}>Clear</button>
      <span style={{ flex: 1 }} />
      {extra}
      <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => setAsk(true)}>🗑️ Delete {n}</button>
      {ask ? (
        <div className="modal-bg top" onClick={() => setAsk(false)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="bulk-del" onClick={(e) => e.stopPropagation()}>
            <h3 id="bulk-del">Delete {n} {n === 1 ? noun : many}?</h3>
            <p>Are you sure you want to delete {n === 1 ? `this ${noun}` : `these ${n} ${many}`}? This can’t be undone.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setAsk(false)}>Cancel</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { setAsk(false); onDelete(); }}>Delete {n}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Header tick box that selects / clears every row shown. */
export const SelAll = ({ on, some, onChange }: { on: boolean; some: boolean; onChange: (v: boolean) => void }) => (
  <input type="checkbox" className="selck" aria-label="Select all" checked={on} ref={(el) => { if (el) el.indeterminate = some && !on; }} onChange={(e) => onChange(e.target.checked)} />
);

/** A small ⓘ that shows a tip on hover, keyboard focus or tap. */
export const InfoTip = ({ text }: { text: string }) => (
  <span className="itip" tabIndex={0} role="note" aria-label={text}>
    ⓘ<span className="itip-box" aria-hidden="true">{text}</span>
  </span>
);

/** A wide pop-up with a title and ✕; Esc or a click outside closes it. */
export function Popup({ title, onClose, children, expandable }: { title: ReactNode; onClose: () => void; children: ReactNode; expandable?: boolean }) {
  // expandable: a ⛶ Full page button (remembered, like the journal editor's)
  const [full, fullBtn] = useFullEditor();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className={'modal-bg' + (expandable && full ? ' full' : '')} onClick={onClose}>
      <div className="modal wide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>{title}</h3>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {expandable ? fullBtn : null}
            <button type="button" className="x" aria-label="Close" onClick={onClose}>✕</button>
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Stat = ({ l, v, c, s, onClick }: { l: string; v: ReactNode; c?: string; s?: string; onClick?: () => void }) => {
  const content = <><small>{l}</small><b style={c ? { color: c } : undefined}>{v}</b>{s ? <small>{s}</small> : null}</>;
  return onClick ? <button type="button" className="stat stat-click" onClick={onClick}>{content}</button> : <div className="stat">{content}</div>;
};

export const Stats = ({ children }: { children: ReactNode }) => <div className="stats">{children}</div>;

export const Bar = ({ pct, cls = '' }: { pct: number; cls?: string }) => (
  <div className="bar">
    <i className={cls} style={{ width: Math.min(100, Math.max(0, pct)) + '%' }} />
  </div>
);

/** Green / red switch for a yes-no field such as "In stock", flipped in place. */
export const YNToggle = ({ on, labels, onChange, tick }: { on: boolean; labels: [string, string]; onChange: (v: boolean) => void; tick?: boolean }) => tick ? (
  // a plain tick box with its label (e.g. ☑ In stock), instead of a switch
  <label className={'yn-tick' + (on ? ' on' : '')}>
    <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
    {on ? labels[0] : labels[1]}
  </label>
) : (
  <label className={'toggle stock' + (on ? ' on' : '')}>
    <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
    <span className="sw" aria-hidden="true" />
    {on ? labels[0] : labels[1]}
  </label>
);

/** Full-screen reading view (journal entries, notes): Esc closes, ← / → move to the previous / next item. */
// open full-page views, newest last, so Back closes only the top one
let fullViewSeq = 0, fullViewStack: number[] = [], fullViewIgnoreUntil = 0, fullViewBodyOverflow = '';
export function FullView({ title, meta, children, onClose, onEdit, onPrint, onPrev, onNext, pageClassName, toolbarActions }: {
  title: ReactNode; meta?: ReactNode; children: ReactNode; onClose: () => void; onEdit?: () => void; onPrint?: () => void; onPrev?: () => void; onNext?: () => void; pageClassName?: string; toolbarActions?: ReactNode;
}) {
  // ◀ the phone's / browser's Back closes it (the top one, when one opened from another), like going back a screen
  const closeRef = useRef(onClose);
  const page = useRef<HTMLDivElement>(null);
  const viewId = useRef(0);
  closeRef.current = onClose;
  useEffect(() => {
    const id = ++fullViewSeq;
    viewId.current = id;
    if (!fullViewStack.length) {
      fullViewBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    fullViewStack.push(id);
    history.pushState({ ...history.state, lmView: id }, '');
    const back = () => {
      if (Date.now() < fullViewIgnoreUntil || history.state?.lmView === id || history.state?.lmForm) return;
      if (fullViewStack[fullViewStack.length - 1] === id) closeRef.current();
    };
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('popstate', back);
      fullViewStack = fullViewStack.filter((x) => x !== id);
      if (!fullViewStack.length) document.body.style.overflow = fullViewBodyOverflow;
      // closed with ✕ / Esc: its Back step goes too (that popstate isn't a Back press)
      if (history.state?.lmView === id) { fullViewIgnoreUntil = Date.now() + 500; history.back(); }
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (fullViewStack[fullViewStack.length - 1] !== viewId.current || page.current?.querySelector('.modal-bg')) return;
      // typing in a box (a sheet's cell, a search, an editor): the keys are its own (← → move the cursor, Esc leaves the cell)
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && onPrev) onPrev();
      else if (e.key === 'ArrowRight' && onNext) onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onPrev, onNext]);
  return (
    <div ref={page} className="fullv" role="dialog" aria-modal="true" aria-label="Full page view">
      <div className="fullv-bar">
        <button type="button" className="fclear" onClick={onPrev} disabled={!onPrev} aria-label="Previous">‹ Prev</button>
        <button type="button" className="fclear" onClick={onNext} disabled={!onNext} aria-label="Next">Next ›</button>
        <span style={{ flex: 1 }} />
        {toolbarActions}
        {onPrint ? <button type="button" className="fclear" onClick={onPrint}>🖨️ Print</button> : null}
        {onEdit ? <button type="button" className="fclear" onClick={onEdit}>✏️ Edit</button> : null}
        <button type="button" className="fclear" onClick={onClose} aria-label="Close full page view">✕ Close</button>
      </div>
      <article className={pageClassName ? `fullv-page ${pageClassName}` : 'fullv-page'}>
        <h1>{title}</h1>
        {meta ? <div className="fullv-meta">{meta}</div> : null}
        {children}
      </article>
    </div>
  );
}

export const Card = ({ title, children, style }: { title?: ReactNode; children: ReactNode; style?: React.CSSProperties }) => (
  <div className="card" style={style}>
    {title ? <h3>{title}</h3> : null}
    {children}
  </div>
);

export function ActivityDetailView({ cover, facts = [], children, ...view }: Pick<
  Parameters<typeof FullView>[0], 'title' | 'meta' | 'onClose' | 'onEdit'
> & { cover?: ReactNode; facts?: [string, ReactNode][]; children?: ReactNode }) {
  const details = facts.filter(([, value]) => value !== '' && value != null && value !== false);
  return <FullView {...view} pageClassName="activity-detail-page">
    <div className="activity-detail-sections">
      {cover}
      {details.length ? <Card title="Details">
        <dl className="kv">{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </Card> : null}
      {children}
    </div>
  </FullView>;
}

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

/**
 * A page with an optional horizontal "Analytics" tab next to its main content.
 * Pass `analytics` only when the page has numbers to summarise.
 */
/** 🗄️ A list's archived rows, in their own section at the bottom, folded until opened (remembered in this browser). */
export function ArchivedFold({ n, id, children }: { n: number; id: string; children: ReactNode }) {
  const key = `lifemgr-arch-${id}`;
  const [open, setOpen] = useState(false);
  useEffect(() => { try { setOpen(localStorage.getItem(key) === '1'); } catch {} }, [key]);
  if (!n) return null;
  const flip = () => { setOpen(!open); try { localStorage.setItem(key, open ? '0' : '1'); } catch {} };
  return (
    <div className="done-sec">
      <button type="button" className="done-h" aria-expanded={open} onClick={flip}><span>{open ? '▾' : '▸'}</span> 🗄️ Archived ({n})</button>
      {open ? children : null}
    </div>
  );
}

/** The store's lists as the top switch sees them: analytics count only what's in 🗂️ All, 👤 Personal or 💼 Work. */
export function useScopedList() {
  const { list } = useStore();
  const scope = useScope();
  return (k: string): any[] => (C[k] ? list(k).filter((r: any) => inScope(C[k], r, scope)) : list(k));
}

/** Same-page tabs: any `before` tabs (e.g. 🗂️ All — the page opens on the first of them), the main view, any `more` tabs ([label, content]), then 📊 Analytics. */
// tabs inside tabs keep their own place in the address
const TabDepth = createContext(0);
export function Tabbed({ label, main, analytics, more: allMore, before: allBefore, aliases }: { label: string; main: ReactNode | ((open: (label: string) => void) => ReactNode); analytics?: ReactNode; more?: [string, ReactNode][]; before?: [string, ReactNode][]; aliases?: Record<string, string> }) {
  // 👤 Personal (the switch) hides a business's tabs (🏢 …), 💼 Work hides the 👤 Personal one
  const scope = useScope();
  const keep = ([l]: [string, ReactNode]) => !(scope === 'life' && (l.startsWith('🏢') || l === '💼 Work'));
  const more = allMore?.filter(keep), before = allBefore?.filter(keep);
  const noMain = scope === 'work' && label === '👤 Personal' && !!(before?.length || more?.length);
  const depth = useContext(TabDepth), param = depth ? 'tab2' : 'tab', analyticsId = useId();
  // the tab named in the address, else the first
  const fromUrl = () => {
    const slug = tabInUrl(param);
    const want = slug && (aliases?.[slug] || slug);
    if (want === 'analytics' && analytics) return 'an';
    if (want && want === slugify(label)) return 'd';
    return [...(allBefore || []), ...(allMore || [])].find(([l]) => slugify(l) === want)?.[0] ?? allBefore?.[0]?.[0] ?? 'd';
  };
  const [picked, setPicked] = useState(fromUrl);
  useEffect(() => {
    const back = () => setPicked(fromUrl());
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  });
  const setTab = (l: string) => { setPicked(l); setTabInUrl(param, l === 'an' ? 'analytics' : slugify(l === 'd' ? label : l)); };
  const shown = [...(before || []), ...(more || [])];
  // a tab the switch hid falls back to the first one still shown
  const tab = (picked === 'd' && noMain) || (picked !== 'd' && picked !== 'an' && !shown.some(([l]) => l === picked)) ? (noMain ? shown[0]?.[0] : 'd') ?? 'd' : picked;
  const renderMain = () => typeof main === 'function' ? main(setTab) : main;
  if (!analytics && !more?.length && !before?.length) return <>{renderMain()}</>;
  const extra = shown.find(([l]) => l === tab);
  return (
    <>
      <div className="sub">
        {(before || []).map(([l]) => <button key={l} className={tab === l ? 'on' : ''} onClick={() => setTab(l)}>{l}</button>)}
        {noMain ? null : <button className={tab === 'd' ? 'on' : ''} onClick={() => setTab('d')}>{label}</button>}
        {(more || []).map(([l]) => <button key={l} className={tab === l ? 'on' : ''} onClick={() => setTab(l)}>{l}</button>)}
        {analytics ? <button className={tab === 'an' ? 'on' : ''} onClick={() => setTab('an')}>📊 Analytics</button> : null}
      </div>
      <TabDepth.Provider value={depth + 1}>{tab === 'an' ? <AnalyticsOrderSurface id={analyticsId}>{analytics}</AnalyticsOrderSurface> : extra ? extra[1] : renderMain()}</TabDepth.Provider>
    </>
  );
}

/** A tab's 📋 List / 📊 Analytics switch: the analytics cover just that tab's items (e.g. All, Personal or one business). */
export function ListOrAnalytics({ list, analytics }: { list: ReactNode; analytics: ReactNode }) {
  const [an, setAn] = useState(false);
  const analyticsId = useId();
  return (
    <>
      <div className="vtog" role="group" aria-label="List or analytics" style={{ marginBottom: 10 }}>
        <button type="button" className={!an ? 'on' : ''} aria-pressed={!an} onClick={() => setAn(false)}>📋 List</button>
        <button type="button" className={an ? 'on' : ''} aria-pressed={an} onClick={() => setAn(true)}>📊 Analytics</button>
      </div>
      {an ? <AnalyticsOrderSurface id={analyticsId}>{analytics}</AnalyticsOrderSurface> : list}
    </>
  );
}

/** Click to reveal a hidden value (IDs, passwords). */
export function MaskCell({ value, hidden }: { value: string; hidden: string }) {
  const [show, setShow] = useState(false);
  return (
    <span style={{ cursor: 'pointer' }} title="Click to show / hide" onClick={() => setShow(!show)}>
      {show ? value : hidden}
    </span>
  );
}

// Categorical series colours (CSS vars --s1…--s8, validated for colour-blind separation in light and dark). Never more than 8:
// a 9th group folds into "Other", drawn in neutral grey.
const PIE_COLORS = Array.from({ length: 8 }, (_, i) => `var(--s${i + 1})`);
const OTHER_COLOR = 'var(--s-other)';

export type ChartMode = 'pie' | 'bar';

/** Pie or bar view for a page's charts, remembered per page in this browser. */
export function useChartMode(key: string, initial: ChartMode = 'pie'): [ChartMode, (m: ChartMode) => void] {
  const [mode, setMode] = useState<ChartMode>(initial);
  useEffect(() => {
    try { const v = localStorage.getItem(`lifemgr-chart-${key}`); if (v === 'pie' || v === 'bar') setMode(v); } catch {}
  }, [key]);
  const set = (m: ChartMode) => {
    setMode(m);
    try { localStorage.setItem(`lifemgr-chart-${key}`, m); } catch {}
  };
  return [mode, set];
}

export const ChartModeToggle = ({ mode, setMode }: { mode: ChartMode; setMode: (m: ChartMode) => void }) => (
  <div className="vtog" role="group" aria-label="Chart type">
    <button type="button" className={mode === 'pie' ? 'on' : ''} aria-pressed={mode === 'pie'} onClick={() => setMode('pie')}>◔ Pie</button>
    <button type="button" className={mode === 'bar' ? 'on' : ''} aria-pressed={mode === 'bar'} onClick={() => setMode('bar')}>▤ Bar</button>
  </div>
);

/** Counts as horizontal bars, largest first, in one hue (the labels carry identity). Up to 12 rows, then "Other". */
function CountBars({ data, fmt = String, title, colors, onPick }: { data: Record<string, number>; fmt?: (v: number) => string; title?: string; colors?: Record<string, string>; onPick?: (label: string) => void }) {
  let e = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (e.length > 12) e = [...e.slice(0, 11), ['Other', e.slice(11).reduce((a, x) => a + x[1], 0)]];
  const tot = e.reduce((a, x) => a + x[1], 0), top = Math.max(...e.map((x) => x[1]), 1);
  return (
    <div className="hb">
      {e.map(([k, v]) => {
        const tip = `${k}: ${fmt(v)} (${Math.round((v / tot) * 100)}%)`;
        return (
          <div className="hb-row cnt" key={k} title={tip} tabIndex={0} aria-label={tip} onClick={() => onPick?.(k)} onKeyDown={(ev) => { if (onPick && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); onPick(k); } }} style={onPick ? { cursor: 'pointer' } : undefined}>
            <span className="hb-l">{withIcon(k, title)}</span>
            <span className="hb-track"><i style={{ width: `${(v / top) * 100}%`, background: k === 'Other' ? 'var(--s-other)' : colors?.[k] || 'var(--s1)' }} /></span>
            <span className="hb-v"><b>{fmt(v)}</b> <small className="mu">{Math.round((v / tot) * 100)}%</small></span>
          </div>
        );
      })}
    </div>
  );
}

export function Pie({ title, data, mode = 'pie', fmt = String, onPick, colors, showAllSlices = false, showTotal = true }: { title: string; data: Record<string, number>; mode?: ChartMode; fmt?: (v: number) => string; onPick?: (label: string) => void; colors?: Record<string, string>; showAllSlices?: boolean; showTotal?: boolean }) {
  // (a chart drawn outside the app's data, e.g. on its own, just has no custom colours)
  const list = useStore()?.list ?? ((): any[] => []);
  const cleanKey = (key: string) => String(key || '')
    .replace(/^[^\p{L}\p{N}]+\s*/u, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s+[>›]\s+/g, SUB_SEP)
    .trim();
  const assigned: Record<string, string> = Object.fromEntries([FIN_CATS_KEY, PROD_CATS_KEY, BIZ_CATS_KEY, WORK_CATS_KEY].flatMap((key) =>
    list(key).map((row: any) => [String(row.name || '').trim(), String(row.color || '').trim()]).filter((x: [string, string]) => x[0] && x[1])
  ));
  Object.keys(assigned).forEach((name) => {
    const color = assigned[name];
    const clean = cleanKey(name);
    assigned[clean] = color;
    assigned[clean.toLowerCase()] = color;
    assigned[topCat(clean)] = color;
    assigned[topCat(clean).toLowerCase()] = color;
  });
  const colorForKey = (key: string) => {
    if (colors?.[key]) return colors[key];
    const direct = cleanKey(key);
    const candidates = [direct, topCat(direct), direct.split(SUB_SEP)[0]];
    return candidates.map((name) => assigned[name] || assigned[name.toLowerCase()]).find(Boolean);
  };
  // the slice (or legend row) pointed at, tapped or focused: shown up front with its share
  const [on, setOn] = useState<number | null>(null);
  if (mode === 'bar') return <Card title={title}>{Object.keys(data).length ? <CountBars data={data} fmt={fmt} title={title} colors={Object.fromEntries(Object.keys(data).map((key) => [key, colorForKey(key)]).filter((x) => x[1]))} onPick={onPick} /> : <Empty>No data yet.</Empty>}</Card>;
  let e = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (!showAllSlices && e.length > 8) {
    const rest = e.slice(7).reduce((a, x) => a + x[1], 0);
    e = [...e.slice(0, 7), ['Other', rest]];
  }
  const colorOf = (k: string, i: number) => colors?.[k] || colorForKey(k) || (k === 'Other' && i === e.length - 1 && e.length === 8 ? OTHER_COLOR : PIE_COLORS[i % PIE_COLORS.length]);
  const tot = e.reduce((a, x) => a + x[1], 0);
  let a = -Math.PI / 2;
  const slices = e.map(([k, v], i) => {
    const frac = v / tot;
    const b = a + frac * 2 * Math.PI;
    const color = colorOf(k, i);
    const hover = {
      tabIndex: 0, role: 'img', 'aria-label': `${k}: ${fmt(v)}, ${Math.round(frac * 100)}%`,
      onPointerEnter: () => setOn(i), onPointerLeave: () => setOn(null), onFocus: () => setOn(i), onBlur: () => setOn(null),
      onPointerDown: () => setOn((x) => (x === i ? null : i)),
      // with `onPick`, a click (or Enter) opens what's behind the slice
      ...(onPick ? { onClick: () => onPick(k), onKeyDown: (ev: any) => { if (ev.key === 'Enter') onPick(k); } } : {}),
      opacity: on === null || on === i ? 1 : 0.35, style: { transition: 'opacity .15s', outline: 'none', cursor: 'pointer' },
    } as const;
    let node: ReactNode;
    if (frac >= 0.9999) {
      node = <circle key={k} cx="100" cy="100" r="90" fill={color} {...hover} />;
    } else {
      const x1 = 100 + 90 * Math.cos(a), y1 = 100 + 90 * Math.sin(a);
      const x2 = 100 + 90 * Math.cos(b), y2 = 100 + 90 * Math.sin(b);
      // the slice pointed at moves out a little, along its middle
      const mid = (a + b) / 2, out = on === i ? 5 : 0;
      node = (
        <path key={k} d={`M100 100L${x1.toFixed(2)} ${y1.toFixed(2)}A90 90 0 ${frac > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z`} fill={color} stroke="var(--sf)" strokeWidth="2"
          transform={out ? `translate(${(Math.cos(mid) * out).toFixed(2)} ${(Math.sin(mid) * out).toFixed(2)})` : undefined} {...hover} />
      );
    }
    a = b;
    return node;
  });
  return (
    <Card title={title}>
      {tot ? (
        <div className="pw">
          <div className="pie-box">
            <svg viewBox="-8 -8 216 216" width="170" height="170" onPointerLeave={() => setOn(null)}>{slices}<circle cx="100" cy="100" r="56" fill="var(--sf)" pointerEvents="none" /></svg>
            {/* in the hole: the slice pointed at (its name, amount and share), else the total */}
            <div className="pie-tip" role="status">
              {on !== null && e[on] ? <>
                <span>{e[on][0]}</span>
                <b>{fmt(e[on][1])}</b>
                <small className="mu">{((e[on][1] / tot) * 100).toFixed(e[on][1] / tot < 0.1 ? 1 : 0)}%</small>
              </> : showTotal ? <>
                <small className="mu">Total</small>
                <b>{fmt(tot)}</b>
              </> : null}
            </div>
          </div>
          <div className="lg">
            {e.map(([k, v], i) => (
              <div key={k} className={(on === i ? 'on' : on !== null ? 'dim' : '') + (onPick ? ' pick' : '')} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} onClick={onPick ? () => onPick(k) : undefined}>
                <i style={{ background: colorOf(k, i) }} />
                {/* pie charts go without icons: just the label */}
                {k} <b>{fmt(v)}</b> <span className="mu">({Math.round((v / tot) * 100)}%)</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty>No data yet.</Empty>
      )}
    </Card>
  );
}

/** Copy text to the clipboard (with a fallback for browsers without the async clipboard API). */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

/** Small 📋 button that copies `text` and briefly shows ✓. */
export function CopyBtn({ text, label = 'Copy link', showLabel = false }: { text: string; label?: string; showLabel?: boolean }) {
  const [done, setDone] = useState<'' | 'ok' | 'fail'>('');
  return (
    <button
      type="button"
      className={'copy' + (done ? ' ' + done : '')}
      title={done === 'ok' ? 'Copied!' : label}
      aria-label={label}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDone((await copyText(text)) ? 'ok' : 'fail');
        setTimeout(() => setDone(''), 1500);
      }}
    >
      {done === 'ok' ? '✓ Copied' : done === 'fail' ? '✕' : showLabel ? `📋 ${label}` : '📋'}
    </button>
  );
}

/** A link that opens in a new tab, with a copy button next to it. */
export function LinkOut({ url, children }: { url: string; children?: ReactNode }) {
  let label: ReactNode = children;
  if (!label) {
    label = shortUrl(url);
  }
  return (
    <span className="linkout">
      <a href={url} target="_blank" rel="noopener noreferrer" title={url}>{label}</a>
      <CopyBtn text={url} />
    </span>
  );
}

/**
 * "+ Add …" button that opens its form in a pop-up. Closing without saving (✕, Escape, clicking outside) asks first.
 * `children` gets `done` to call once the entry is saved.
 */
/** Editor pop-ups (journal, notes) can grow to the whole screen; the choice is remembered in this browser. */
export function useFullEditor(initiallyFull = false): [boolean, ReactNode] {
  const [full, setFull] = useState(initiallyFull);
  useEffect(() => { if (!initiallyFull) try { setFull(localStorage.getItem('lifemgr-editor-full') === '1'); } catch {} }, [initiallyFull]);
  const toggle = () => {
    const v = !full;
    setFull(v);
    if (!initiallyFull) try { localStorage.setItem('lifemgr-editor-full', v ? '1' : '0'); } catch {}
  };
  return [full, <button key="full" type="button" className="fclear" onClick={toggle} title={full ? 'Back to a pop-up' : 'Use the whole screen'}>{full ? '🗗 Exit full page' : '⛶ Full page'}</button>];
}

/** A screen-wide, non-dismissible wait state for photo uploads: nothing behind it can be clicked, typed in or closed. */
export function UploadOverlay({ label = 'Uploading…' }: { label?: string }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="upload-lock" role="alertdialog" aria-modal="true" aria-live="assertive">
      <div className="upload-lock-box"><span className="upload-lock-spin" aria-hidden="true" /><b>{label}</b></div>
    </div>, document.body);
}

export function AddPopup({ label, title, children, expandable, initiallyFull, busy }: { label: string; title?: string; children: (done: () => void) => ReactNode; expandable?: boolean; initiallyFull?: boolean; busy?: boolean }) {
  const [full, fullBtn] = useFullEditor(initiallyFull);
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!open || busy) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') (ask ? setAsk(false) : setAsk(true)); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, ask, busy]);
  const requestClose = () => { if (!busy) setAsk(true); };
  const close = () => { setOpen(false); setAsk(false); setN(n + 1); };
  return (
    <>
      <div className="lbar"><button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => setOpen(true)}>＋ {label}</button></div>
      {open ? (
        <div className={'modal-bg' + (expandable && full ? ' full' : '')} onClick={requestClose}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-label={title || label} inert={busy} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h3 style={{ marginRight: 'auto' }}>＋ {title || label}</h3>
              {expandable ? fullBtn : null}
              <button type="button" className="x" aria-label="Close" disabled={busy} onClick={requestClose}>✕</button>
            </div>
            <div key={n}>{children(close)}</div>
          </div>
        </div>
      ) : null}
      {open && ask ? (
        <div className="modal-bg top" onClick={() => setAsk(false)}>
          <div className="modal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Exit without saving?</h3>
            <p>Are you sure you want to exit? Any changes you made won’t be saved.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setAsk(false)}>Keep editing</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={close}>Exit</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
