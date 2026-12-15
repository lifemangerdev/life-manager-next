'use client';
import { useEffect, useRef, useState } from 'react';

/*
 * ✋ Dragging cards into place, with a mouse or a finger (a browser's own drag and drop doesn't work with touch): press
 * and hold a card on a phone (or press and move with a mouse), and it follows the pointer; a placeholder shows where it
 * will land — above or below the card under the pointer, or at the end of a group — and letting go puts it there.
 *
 * Mark each group with zone(group, count) and each card with item(id, group, index); show placeholder(group, index)
 * where `at` says. onDrop gets the card's id, the group and the place it was dropped at.
 */
export type SortAt = { group: string; index: number };
const HOLD_MS = 350, MOVE_PX = 6, EDGE = 70;
type SortPointerEvent = React.PointerEvent<HTMLElement> | PointerEvent;
type SortKeyboardEvent = React.KeyboardEvent<HTMLElement> | KeyboardEvent;

/**
 * Several cards can be picked (their ○ button, or Ctrl / ⌘ / Shift-click) and dragged together: onDrop then gets every
 * picked id (in the order they're shown), the dragged one among them.
 */
export function usePointerSort(onDrop: (id: string, group: string, index: number, ids: string[]) => void) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const pickedRef = useRef<string[]>([]);
  pickedRef.current = picked;
  const togglePick = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const clearPicked = () => setPicked([]);
  useEffect(() => {
    if (!picked.length) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPicked([]); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [picked.length]);
  const [at, setAtState] = useState<SortAt | null>(null);
  const atRef = useRef<SortAt | null>(null);
  const setAt = (v: SortAt | null) => {
    const a = atRef.current;
    if (a === v || (a && v && a.group === v.group && a.index === v.index)) return;
    atRef.current = v;
    setAtState(v);
  };
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const cleanup = useRef<() => void>(() => {});
  const clickCleanup = useRef<() => void>(() => {});
  useEffect(() => () => { cleanup.current(); clickCleanup.current(); }, []);

  const item = (id: string, group: string, index: number) => ({
    'data-sort-id': id,
    onKeyDown: (e: SortKeyboardEvent) => {
      if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key) || (e.target as HTMLElement).closest('input, select, textarea, [contenteditable="true"]')) return;
      e.preventDefault(); e.stopPropagation();
      const order = [...document.querySelectorAll<HTMLElement>('[data-sort-id]')].map((el) => el.dataset.sortId || '');
      const ids = pickedRef.current.includes(id) ? [...new Set(order.filter((key) => pickedRef.current.includes(key)))] : [id];
      dropRef.current(id, group, Math.max(0, e.key === 'ArrowUp' ? index - 1 : index + 2), ids);
    },
    'data-sort-group': group,
    'data-sort-index': index,
    // the browser's own dragging of a card's photo or text would cancel this one (so a card with a picture wouldn't drop)
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
    // Ctrl / ⌘ / Shift-click picks it (or unpicks it), to drag several at once
    onClickCapture: (e: React.MouseEvent) => { if (e.ctrlKey || e.metaKey || e.shiftKey) { e.preventDefault(); e.stopPropagation(); togglePick(id); } },
    'data-picked': picked.includes(id) ? '1' : undefined,
    onPointerDown: (e: SortPointerEvent) => {
      // from anywhere on the card, its name too (a click or tap that doesn't move still opens it); not from a box you type or pick in
      if (e.button !== 0 || (e.target as HTMLElement).closest('input, select, textarea, label, [contenteditable="true"]')) return;
      const el = e.currentTarget as HTMLElement, x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse';
      // with a mouse: no text selection or image drag starting from the press
      if (!touch) e.preventDefault();
      let started = false, ghost: HTMLElement | null = null, dx = 0, dy = 0, timer: ReturnType<typeof setTimeout> | undefined, scroller: ReturnType<typeof setInterval> | undefined, lastY = y0;
      const begin = (x: number, y: number) => {
        started = true;
        const box = el.getBoundingClientRect();
        dx = x - box.left; dy = y - box.top;
        ghost = el.cloneNode(true) as HTMLElement;
        ghost.classList.add('sort-ghost');
        // dragging one of several picked: they all go, and the copy says how many more
        const many = pickedRef.current.includes(id) ? pickedRef.current.length : 1;
        if (many > 1) { const b = document.createElement('span'); b.className = 'sort-many'; b.textContent = `+${many - 1}`; ghost.append(b); }
        Object.assign(ghost.style, { position: 'fixed', left: `${x - dx}px`, top: `${y - dy}px`, width: `${box.width}px`, pointerEvents: 'none', zIndex: '9999', margin: '0' });
        document.body.append(ghost);
        document.body.classList.add('sorting');
        try { navigator.vibrate?.(15); } catch {}
        setDragging(id);
        // near the top or bottom of the screen, the page scrolls
        scroller = setInterval(() => { if (lastY < EDGE) window.scrollBy(0, -12); else if (lastY > window.innerHeight - EDGE) window.scrollBy(0, 12); }, 30);
      };
      const place = (x: number, y: number) => {
        const hit = document.elementFromPoint(x, y) as HTMLElement | null;
        if (!hit || hit.closest('[data-sort-ph]')) return; // over the placeholder: it stays where it is
        const card = hit.closest('[data-sort-id]') as HTMLElement | null, zone = hit.closest('[data-sort-zone]') as HTMLElement | null;
        if (card && zone && zone.contains(card)) {
          const b = card.getBoundingClientRect(), i = +(card.dataset.sortIndex || 0);
          setAt({ group: card.dataset.sortGroup || '', index: y > b.top + b.height / 2 ? i + 1 : i });
        } else if (zone) {
          // between cards (the gaps, a heading): before the first card lower down, so the placeholder doesn't jump to the end
          const group = zone.dataset.sortZone || '';
          const cards = [...zone.querySelectorAll('[data-sort-id]')].filter((c) => (c as HTMLElement).dataset.sortGroup === group) as HTMLElement[];
          const next = cards.find((c) => { const b = c.getBoundingClientRect(); return y < b.top + b.height / 2; });
          setAt({ group, index: next ? +(next.dataset.sortIndex || 0) : +(zone.dataset.sortCount || 0) });
        }
        else setAt(null);
      };
      const move = (ev: PointerEvent) => {
        lastY = ev.clientY;
        if (!started) {
          const far = Math.hypot(ev.clientX - x0, ev.clientY - y0) > MOVE_PX;
          // a finger that moves before the hold is up is scrolling, not dragging
          if (touch) { if (far) end(); return; }
          if (!far) return;
          begin(ev.clientX, ev.clientY);
        }
        if (ghost) { ghost.style.left = `${ev.clientX - dx}px`; ghost.style.top = `${ev.clientY - dy}px`; }
        place(ev.clientX, ev.clientY);
      };
      // while dragging with a finger, the page doesn't scroll under it
      const noScroll = (ev: TouchEvent) => { if (started) ev.preventDefault(); };
      const up = () => {
        const was = started, where = atRef.current;
        end();
        if (!was) return;
        // the click that ends a drag doesn't open the card
        clickCleanup.current();
        const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener('click', swallow, { capture: true, once: true });
        const target = window;
        const clickTimer = setTimeout(() => target.removeEventListener('click', swallow, { capture: true }), 50);
        clickCleanup.current = () => { clearTimeout(clickTimer); target.removeEventListener('click', swallow, { capture: true }); };
        if (!where) return;
        // the picked ones, in the order they're shown (or just this one when it isn't picked)
        const order = [...document.querySelectorAll('[data-sort-id]')].map((x) => (x as HTMLElement).dataset.sortId || '');
        const ids = pickedRef.current.includes(id) ? [...new Set(order.filter((x) => pickedRef.current.includes(x)))] : [id];
        dropRef.current(id, where.group, where.index, ids.length ? ids : [id]);
        if (ids.length > 1) setPicked([]);
      };
      const end = () => {
        clearTimeout(timer); clearInterval(scroller);
        ghost?.remove(); ghost = null;
        document.body.classList.remove('sorting');
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', end);
        window.removeEventListener('touchmove', noScroll);
        cleanup.current = () => {};
        if (started) { started = false; setDragging(null); setAt(null); }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', end);
      window.addEventListener('touchmove', noScroll, { passive: false });
      cleanup.current = end;
      if (touch) timer = setTimeout(() => { begin(x0, y0); place(x0, y0); }, HOLD_MS);
    },
  });
  const zone = (group: string, count: number) => ({ 'data-sort-zone': group, 'data-sort-count': count });
  /** Where the dragged card would land, unless that's where it already is. */
  const showsAt = (group: string, index: number, ids: string[]) => {
    if (!dragging || at?.group !== group || at.index !== index) return false;
    const from = ids.indexOf(dragging);
    return !(from >= 0 && (index === from || index === from + 1));
  };
  /** ○ / ● on a card: picks it to drag along with others */
  const pickBtn = (id: string, name = 'this') => (
    <button type="button" className={'x sort-pick' + (picked.includes(id) ? ' on' : '')} aria-pressed={picked.includes(id)} title={picked.includes(id) ? 'Picked: drag any picked one to move them all' : 'Pick to move several; Alt+↑ / Alt+↓ reorders with the keyboard'} aria-label={`${picked.includes(id) ? 'Unpick' : 'Pick'} ${name}`} onClick={(e) => { e.stopPropagation(); togglePick(id); }}>{picked.includes(id) ? '●' : '○'}</button>
  );
  /** while some are picked: how many, and Clear */
  const pickBar = picked.length ? (
    <div className="sort-bar" role="status"><b>{picked.length} picked</b><span className="mu">drag any of them to move them all</span><button type="button" className="fclear" onClick={clearPicked}>✕ Clear</button></div>
  ) : null;
  return { dragging, at, item, zone, showsAt, picked, togglePick, clearPicked, pickBtn, pickBar };
}

/** The new order of a group after dropping several (in order) at `index`: everyone renumbered (0, 1, 2…). */
export function placeManyIn<T extends { id: any }>(rows: T[], moved: T[], index: number): T[] {
  const ids = new Set(moved.map((m) => String(m.id)));
  const before = rows.slice(0, index).filter((r) => ids.has(String(r.id))).length;
  const rest = rows.filter((r) => !ids.has(String(r.id)));
  rest.splice(Math.max(0, Math.min(rest.length, index - before)), 0, ...moved);
  return rest;
}

/** The new order of a group after dropping `id` at `index`: everyone renumbered (0, 1, 2…). */
export function placeIn<T extends { id: any }>(rows: T[], moved: T, index: number): T[] {
  const from = rows.findIndex((r) => String(r.id) === String(moved.id));
  const rest = rows.filter((r) => String(r.id) !== String(moved.id));
  rest.splice(from >= 0 && from < index ? index - 1 : index, 0, moved);
  return rest;
}
