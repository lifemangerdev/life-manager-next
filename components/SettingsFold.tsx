'use client';
import { ReactNode, useEffect, useRef, useState } from 'react';

/*
 * ⚙️ Settings: each box (card) folds by clicking its title, and ▾ Expand all / ▸ Collapse all at the top. What's
 * folded is remembered in this browser, by the box's title.
 */
const KEY = 'lifemgr-settings-folded';
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (v: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(v.slice(-200))); } catch {} };
const titleOf = (c: Element) => (c.querySelector(':scope > h3')?.textContent || '').trim();

/** 🔎 a box matches when every word typed is in its title or anything in it (labels, options, notes). */
export const boxMatches = (text: string, q: string) => { const t = text.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => t.includes(w)); };

export function SettingsFold({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // 🔎 search: the boxes of the tab shown that match stay (opened, if folded); the rest are hidden while searching
  const [q, setQ] = useState('');
  const [hits, setHits] = useState(-1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const apply = () => {
      const cards = [...el.querySelectorAll('.card')].filter((c) => !c.parentElement?.closest('.card'));
      if (!q.trim()) { cards.forEach((c) => c.classList.remove('sf-miss', 'sf-hit')); setHits(-1); return; }
      let n = 0;
      cards.forEach((c) => { const ok = boxMatches(c.textContent || '', q); c.classList.toggle('sf-miss', !ok); c.classList.toggle('sf-hit', ok); if (ok) n++; });
      setHits(n);
    };
    apply();
    const mo = new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((x) => x instanceof Element && (x.matches('.card') || x.querySelector('.card'))))) apply(); });
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [q]);
  // the boxes shown now (a tab switch or a box appearing later) fold as remembered
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const apply = () => { const f = new Set(read()); el.querySelectorAll('.card').forEach((c) => { const t = titleOf(c); if (t) c.classList.toggle('folded', f.has(t)); }); };
    apply();
    const mo = new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n instanceof Element && (n.matches('.card') || n.querySelector('.card'))))) apply(); });
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  const all = (fold: boolean) => {
    const el = box.current;
    if (!el) return;
    const f = new Set(read());
    el.querySelectorAll('.card').forEach((c) => { const t = titleOf(c); if (!t) return; c.classList.toggle('folded', fold); if (fold) f.add(t); else f.delete(t); });
    write([...f]);
  };
  const onClick = (e: React.MouseEvent) => {
    const h = (e.target as HTMLElement).closest('.card > h3');
    if (!h || !box.current?.contains(h) || (e.target as HTMLElement).closest('button, a, input, select, label')) return;
    const c = h.parentElement!, t = titleOf(c);
    const fold = !c.classList.contains('folded');
    c.classList.toggle('folded', fold);
    const f = new Set(read()); if (fold) f.add(t); else f.delete(t); write([...f]);
  };
  return (
    <div ref={box} className="sfold" onClick={onClick}>
      <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 8px', gap: 6 }}>
        <input type="search" className="set-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search settings…" aria-label="Search settings" />
        <button type="button" className="fclear" onClick={() => all(false)}>▾ Expand all</button>
        <button type="button" className="fclear" onClick={() => all(true)}>▸ Collapse all</button>
      </div>
      {q.trim() && hits === 0 ? <p className="mu set-nohit" role="status">No setting here matches “{q.trim()}”: try the 👤 Personal, 🏢 Business or 🗂️ All tab.</p> : null}
      {children}
    </div>
  );
}
