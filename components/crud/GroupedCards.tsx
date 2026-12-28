'use client';
import { createPortal } from 'react-dom';
import { createContext, FormEvent, Fragment, InputHTMLAttributes, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { ASK_FIRST, C, COUNTRY_CODES, delegName, Field, inScope, LEARNING_RESOURCES, monthlyLabel, workDefaults } from '@/lib/config';
import { splitLinks } from '@/lib/links';
import { MEAL_SLOTS } from '@/lib/meals';
import { blocksOf, boldParts, indentLines, inList, isFormatted, ListNode, nextMarker, toggleList } from '@/lib/richtext';
import { colourCss } from '@/lib/colours';
import { fullInMemory, keepSmallCopy, loadFull, smallCopy } from '@/lib/photocache';
import { useScope } from '@/lib/scope';
import { fromCommas, DAYS, fmtDate, fmtDateTime, fmtTime, maskLast4, money, today, weekDays, daysAgo } from '@/lib/util';
import { placeManyIn, usePointerSort } from '../PointerSort';
import { attDB, shrinkImage, useStore } from '@/lib/store';
import { isMapsLink, parseMapsLink } from '@/lib/geo';
import { nameKey, uniqByName } from '@/lib/categories';
import { Cropper } from '../Cropper';
import { appLang, t } from '@/lib/i18n';
import { registerSheet, Sheet } from '@/lib/export';
import { CopyBtn, Empty, LinkOut, MaskCell, SelAll, SelBar, useSelection, YNToggle } from '../ui';
import { AttImg, FoldAllBar, FoldBtn, fieldVal, refOpts, useFolded } from '../Crud';

// 🗂️ Rows as cards by group, and Group by (any list's rows by any of its fields) — split out of Crud.tsx
/** 🗂️ A field rows can be grouped by: a dropdown, chips, tags, a link to another list or a tick box (not hidden ones). */
export const groupsBy = (f: Field) => ['select', 'multi', 'chips', 'tags', 'ref', 'combo', 'checkbox'].includes(f.t || 'text') && !f.hide && !f.noShow && f.n !== 'arch';
export const GB_KEY = (k: string) => `lifemgr-groupby-${k}`;
/**
 * 🗂️ Group by: any list as a card per value of the field picked (remembered per list in this browser). A row with several
 * values (chips, tags) is in each of their cards; a category's sub-categories are sub-cards. ✋ Dragged into another card,
 * a row takes that value (one with several values gets it added).
 */
export function GroupByView({ k, fields, rows, onOpen, nameOf, photoF, readOnly }: { k: string; fields: Field[]; rows: any[]; onOpen: (r: any) => void; nameOf: (r: any) => string; photoF?: Field; readOnly?: boolean }) {
  const { list, patch } = useStore();
  const [by, setByState] = useState(() => { try { const v = localStorage.getItem(GB_KEY(k)); if (v && fields.some((f) => f.n === v)) return v; } catch {} return fields[0].n; });
  const setBy = (v: string) => { setByState(v); try { localStorage.setItem(GB_KEY(k), v); } catch {} };
  const f = fields.find((x) => x.n === by) || fields[0];
  const none = `No ${f.l.replace(/\?$/, '').toLowerCase()}`;
  const yn = f.yn || ['Yes', 'No'];
  const refs = f.t === 'ref' ? refOpts(f, list) : [];
  const many = ['multi', 'chips', 'tags'].includes(f.t || '');
  const values = (r: any): string[] => {
    const v = fieldVal(f, r, list);
    if (f.t === 'checkbox') return [v ? yn[0] : yn[1]];
    if (f.t === 'ref') { const o = refs.find((x) => x.v === String(v ?? '')); return o ? [o.l] : []; }
    return ([] as any[]).concat(v ?? []).map((x) => String(x ?? '').trim()).filter(Boolean);
  };
  const SEP = ' › ';
  const subbed = !many && rows.some((r) => values(r).some((v) => v.includes(SEP)));
  const top = (v: string) => (subbed ? v.split(SEP)[0] : v);
  const opts = f.t === 'checkbox' ? yn : Array.isArray(f.o) ? f.o.flatMap((x: any) => (typeof x === 'string' ? [x] : [...(x.self ? [x.g] : []), ...(x.o || []).map((y: string) => `${x.g} › ${y}`)])) : [];
  const move = (r: any, g: string) => {
    if (g === none) return patch(k, r.id, { [f.n]: f.t === 'checkbox' ? false : many ? [] : '', edited: new Date().toISOString() });
    let v: any = g;
    if (f.t === 'checkbox') v = g === yn[0];
    else if (f.t === 'ref') v = refs.find((x) => x.l === g)?.v ?? '';
    else if (many) { const now: string[] = ([] as string[]).concat(r[f.n] || []); v = now.length > 1 ? [...new Set([...now, g])] : [g]; }
    patch(k, r.id, { [f.n]: v, edited: new Date().toISOString() });
  };
  return (
    <>
      <label className="gb-pick">🗂️ Group by{' '}
        <select value={f.n} onChange={(e) => setBy(e.target.value)} aria-label="Group by">
          {fields.map((x) => <option key={x.n} value={x.n}>{x.ic} {x.l.replace(/\?$/, '')}</option>)}
        </select>
      </label>
      <GroupedCards k={k} rows={rows} none={none} nameOf={nameOf}
        groupOf={(r) => [...new Set(values(r).map(top))]}
        subOf={subbed ? (r) => values(r)[0]?.split(SEP)[1] || '' : undefined}
        groupLabel={(g) => { const ic = f.vic?.(list, g); return `${ic ? ic + ' ' : ''}${g}`; }}
        extraGroups={opts} groupOrder={opts.length ? opts : undefined}
        onOpen={onOpen}
        onMove={readOnly || f.derive ? undefined : move}
        img={(r) => (photoF && r[photoF.n] ? <AttImg att={r[photoF.n]} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">{f.ic}</span>)} />
    </>
  );
}

/**
 * Rows as a card per group (a team's designations, vendors' categories): each row can be marked (⭐ starred, 📌 pinned) to
 * come first in its group, right there; a row can be in several groups (`groupOf` gives a list), and one in none goes in `none`, last.
 */
export function GroupedCards({ k, rows, extraGroups = [], groupOf, groupLabel, groupExtra, none, mark, onOpen, img, onMove, badge, onReorder, subOf, subsOf, subLabel, groupOrder, nameOf }: {
  k: string; rows: any[]; groupOf: (r: any) => string | string[]; groupLabel?: (g: string, rows: any[]) => ReactNode; none: string;
  /** a 📌 / ⭐ to mark a row (marked ones first); without it, none */
  mark?: { field: string; on: string; off: string; word: string; done?: string; single?: boolean }; onOpen: (r: any) => void; img: (r: any) => ReactNode;
  groupExtra?: (g: string) => ReactNode; extraGroups?: string[];
  /** ✋ with it, a row can be dragged (held on a phone) into another group, which it then joins (e.g. a budget item's business area);
   *  with sub-cards, dropped in one the group is "Group › Sub" */
  onMove?: (row: any, group: string) => void;
  /** something small after a row's name (e.g. a budget item's 🟢 in stock / 🔴 out of stock) */
  badge?: (row: any) => ReactNode;
  /** ✋ dragged within its own group: the group's rows in their new order (to save, e.g. as `ord`); its rows then go by `ord` */
  onReorder?: (rows: any[]) => void;
  /** 🗂️ a sub-card per sub-group inside each card (e.g. a category's sub-categories): a row's sub-group, every sub-group a card has
   *  (empty ones too, to drop into) and how its heading reads */
  subOf?: (r: any) => string; subsOf?: (g: string) => string[]; subLabel?: (sub: string, g: string) => ReactNode;
  /** the cards in this order (e.g. One-time, Daily, Weekly…), any others after them A–Z */
  groupOrder?: string[];
  /** what a row is called, when it isn't its name or title (e.g. a task's text) */
  nameOf?: (r: any) => string;
}) {
  const { patch } = useStore();
  const folds = useFolded(true);
  const SEP = ' › ';
  const g = (r: any): string[] => { const v = ([] as string[]).concat(groupOf(r) || []).filter(Boolean); return v.length ? v : [none]; };
  const nameOfRow = (r: any) => (nameOf ? nameOf(r) : String(r.name ?? r.title ?? ''));
  // a row's sub-group in a card: only one that still exists there (one since removed, e.g. a deleted sub-category, puts it in the card itself)
  const subIn = (r: any, grp?: string) => { const v = subOf ? String(subOf(r) || '').trim() : ''; return v && (!subsOf || grp === undefined || subsOf(grp).includes(v)) ? v : ''; };
  // a drop place: a card ("Food") or one of its sub-cards ("Food › Dairy")
  const split = (key: string) => { const i = subOf ? key.indexOf(SEP) : -1; return i < 0 ? { top: key, sub: '' } : { top: key.slice(0, i), sub: key.slice(i + SEP.length) }; };
  const byOrder = (a: any, b: any) => (onReorder ? (a.ord ?? 1e9) - (b.ord ?? 1e9) : 0);
  const itemsOf = (key: string) => {
    const { top, sub } = split(key);
    return rows.filter((r) => g(r).includes(top) && (!subOf || subIn(r, top) === sub)).sort((a, b) => (mark ? Number(!!b[mark.field]) - Number(!!a[mark.field]) : 0) || byOrder(a, b) || nameOfRow(a).localeCompare(nameOfRow(b)));
  };
  // every picked one goes (or just the one dragged); within its own group, it's put where it was dropped
  const sort = usePointerSort((_id, key, index, ids) => {
    const moved = ids.map((id) => rows.find((x) => String(x.id) === id)).filter(Boolean) as any[];
    const { top, sub } = split(key);
    moved.forEach((r) => { if (onMove && (!g(r).includes(top) || (subOf && subIn(r, top) !== sub))) onMove(r, top === none ? none : key); });
    if (onReorder) onReorder(placeManyIn(itemsOf(key), moved, index));
  });
  const ph = (key: string, ids: string[], i: number) => (onMove && sort.showsAt(key, i, ids) ? <div key={'ph' + i} data-sort-ph className="goal-drop-ph in-list" aria-hidden="true">Drop here</div> : null);
  const rank = (x: string) => { const i = groupOrder ? groupOrder.indexOf(x) : -1; return i < 0 ? 1e6 : i; };
  const groups = [...new Set([...rows.flatMap(g), ...extraGroups])].sort((a, b) => Number(a === none) - Number(b === none) || rank(a) - rank(b) || a.localeCompare(b));
  // a card's (or sub-card's) rows, with the placeholder where a dragged one would land
  const list = (key: string, items: any[]) => <>
    {items.map((r, i) => [ph(key, items.map((x) => String(x.id)), i), (
      <div key={r.id} className={'role-p' + (mark && r[mark.field] ? ' starred' : '') + (onMove ? ' sortable' : '') + (sort.dragging === String(r.id) ? ' dragging' : '')} {...(onMove ? sort.item(String(r.id), key, i) : {})}>
        {mark ? <button type="button" className="x role-star" aria-pressed={!!r[mark.field]} aria-label={`${r[mark.field] ? 'Un' + mark.word.toLowerCase() : mark.word} ${nameOfRow(r)}`} title={r[mark.field] ? mark.done || `${mark.word}ned` : mark.word} onClick={() => { const now = new Date().toISOString(); const turningOn = !r[mark.field]; if (turningOn && mark.single) for (const s of rows) if (s.id !== r.id && s[mark.field]) patch(k, s.id, { [mark.field]: false, edited: now }); patch(k, r.id, { [mark.field]: turningOn, edited: now }); }}>{r[mark.field] ? mark.on : mark.off}</button> : null}
        <button type="button" className="role-n withpic" onClick={() => onOpen(r)} title="Open">{img(r)}<span>{nameOfRow(r)}</span></button>{badge?.(r)}{onMove ? sort.pickBtn(String(r.id), nameOfRow(r)) : null}
      </div>
    )])}
    {ph(key, items.map((x) => String(x.id)), items.length)}
  </>;
  const foldKeys = groups.flatMap((grp) => [`grp:${k}:${grp}`, ...(subOf && grp !== none ? [...new Set([...(subsOf?.(grp) || []), ...rows.filter((r) => g(r).includes(grp)).map((r) => subIn(r, grp))])].filter(Boolean).map((sub) => `grp:${k}:${grp}${SEP}${sub}`) : [])]);
  return (
    <>
    <FoldAllBar keys={foldKeys} />
    {onMove ? sort.pickBar : null}
    {/* a budget item's whole name shows, wrapping, not cut off with … */}
    <div className={'roles' + (k === 'bud' ? ' roles-wrap' : '')}>
      {groups.map((grp) => {
        const all = rows.filter((r) => g(r).includes(grp));
        const items = itemsOf(grp);
        const marked = mark ? all.filter((r) => r[mark.field]).length : 0;
        const subs = subOf && grp !== none ? [...new Set([...(subsOf?.(grp) || []), ...all.map((r) => subIn(r, grp))])].filter(Boolean).sort((a, b) => a.localeCompare(b)) : [];
        return (
          <section key={grp} className={'card role-c' + (onMove && sort.dragging && sort.at?.group === grp ? ' drop-into' : '')} {...(onMove ? sort.zone(grp, items.length) : {})}>
            <h4><FoldBtn folded={folds.is(`grp:${k}:${grp}`)} onFlip={() => folds.flip(`grp:${k}:${grp}`)} label={grp} />{grp === none ? <span className="mu">{grp}</span> : groupLabel ? groupLabel(grp, all) : grp} <small className="mu">{all.length}{marked && mark ? ` · ${mark.on} ${marked}` : ''}</small></h4>
            {folds.is(`grp:${k}:${grp}`) ? null : <>
            {groupExtra?.(grp)}
            {list(grp, items)}
            {subs.map((sub) => {
              const key = `${grp}${SEP}${sub}`, its = itemsOf(key);
              return (
                <div key={sub} className={'role-sub' + (onMove && sort.dragging && sort.at?.group === key ? ' drop-into' : '')} {...(onMove ? sort.zone(key, its.length) : {})}>
                  <h5><FoldBtn folded={folds.is(`grp:${k}:${key}`)} onFlip={() => folds.flip(`grp:${k}:${key}`)} label={sub} />{subLabel ? subLabel(sub, grp) : sub} <small className="mu">{its.length}</small></h5>
                  {folds.is(`grp:${k}:${key}`) ? null : its.length || (onMove && sort.dragging && sort.at?.group === key) ? list(key, its) : <small className="mu role-sub-empty">Nothing here</small>}
                </div>
              );
            })}
            </>}
          </section>
        );
      })}
    </div>
    </>
  );
}

