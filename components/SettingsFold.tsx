'use client';
import { ReactNode, useEffect, useRef } from 'react';

/*
 * ⚙️ Settings: each box (card) folds by clicking its title, and ▾ Expand all / ▸ Collapse all at the top. What's
 * folded is remembered in this browser, by the box's title.
 */
const KEY = 'lifemgr-settings-folded';
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (v: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(v.slice(-200))); } catch {} };
const titleOf = (c: Element) => (c.querySelector(':scope > h3')?.textContent || '').trim();

export function SettingsFold({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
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
        <button type="button" className="fclear" onClick={() => all(false)}>▾ Expand all</button>
        <button type="button" className="fclear" onClick={() => all(true)}>▸ Collapse all</button>
      </div>
      {children}
    </div>
  );
}
