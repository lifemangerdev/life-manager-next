'use client';
import { createPortal } from 'react-dom';
import { createContext, FormEvent, Fragment, InputHTMLAttributes, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
import { AttImg, FoldAllBar, FoldBtn, fieldVal, refOpts, textOrder, useFolded } from '../Crud';

// 🗂️ Rows as cards by group, and Group by (any list's rows by any of its fields) — split out of Crud.tsx
const GROUP_SEP = ' › ';
const YES_NO = ['Yes', 'No'];
// Long lists can have tens of thousands of groups (tags) or tens of thousands of rows in one group:
// draw each card / group in pages so opening 🗂️ Group by never freezes the browser.
const GROUP_ITEMS_FIRST = 50;
const GROUP_ITEMS_STEP = 200;
const GROUP_CARDS_FIRST = 40;
const GROUP_CARDS_STEP = 80;
const GROUP_SUBS_FIRST = 15;
const GROUP_SUBS_STEP = 50;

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
  const listRef = useRef(list);
  listRef.current = list;
  const [by, setByState] = useState(() => { try { const v = localStorage.getItem(GB_KEY(k)); if (v && fields.some((f) => f.n === v)) return v; } catch {} return fields[0].n; });
  const setBy = (v: string) => { setByState(v); try { localStorage.setItem(GB_KEY(k), v); } catch {} };
  const f = fields.find((x) => x.n === by) || fields[0];
  const none = `No ${f.l.replace(/\?$/, '').toLowerCase()}`;
  const yn = f.yn || YES_NO;
  const many = ['multi', 'chips', 'tags'].includes(f.t || '');
  const refListRows = f.t === 'ref' && f.ref ? list(f.ref) : null;
  const refs = useMemo(() => (f.t === 'ref' ? refOpts(f, listRef.current) : []), [f, refListRows]);
  const refLabelByVal = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of refs) if (!m.has(o.v)) m.set(o.v, String(o.l ?? ''));
    return m;
  }, [refs]);
  const refValByLabel = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of refs) if (!m.has(String(o.l))) m.set(String(o.l), o.v);
    return m;
  }, [refs]);
  const values = useCallback((r: any): string[] => {
    const v = fieldVal(f, r, listRef.current);
    if (f.t === 'checkbox') return [v ? yn[0] : yn[1]];
    if (f.t === 'ref') { const l = refLabelByVal.get(String(v ?? '')); return l !== undefined ? [l] : []; }
    return ([] as any[]).concat(v ?? []).map((x) => String(x ?? '').trim()).filter(Boolean);
  }, [f, yn, refLabelByVal]);
  // each row's values computed once, not re-computed for every group and sub-group it belongs to
  const derived = useMemo(() => {
    const allVals = new Map<any, string[]>();
    let subbed = false;
    for (const r of rows) {
      const vs = values(r);
      allVals.set(r, vs);
      if (!many && !subbed && vs.some((v) => v.includes(GROUP_SEP))) subbed = true;
    }
    return { allVals, subbed };
  }, [rows, values, many]);
  const subbed = derived.subbed;
  const groupOf = useCallback((r: any) => {
    const vs = derived.allVals.get(r) || [];
    return [...new Set(vs.map((v) => (subbed ? v.split(GROUP_SEP)[0] : v)))];
  }, [derived, subbed]);
  const subOf = useMemo(() => subbed ? (r: any) => derived.allVals.get(r)?.[0]?.split(GROUP_SEP)[1] || '' : undefined, [subbed, derived]);
  const groupLabel = useCallback((g: string) => { const ic = f.vic?.(list, g); return `${ic ? ic + ' ' : ''}${g}`; }, [f, list]);
  const img = useCallback((r: any) => (photoF && r[photoF.n] ? <AttImg att={r[photoF.n]} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">{f.ic}</span>), [photoF, f.ic]);
  const opts = useMemo(() => f.t === 'checkbox' ? yn : Array.isArray(f.o) ? f.o.flatMap((x: any) => (typeof x === 'string' ? [x] : [...(x.self ? [x.g] : []), ...(x.o || []).map((y: string) => `${x.g} › ${y}`)])) : [], [f, yn]);
  const move = (r: any, g: string) => {
    if (g === none) return patch(k, r.id, { [f.n]: f.t === 'checkbox' ? false : many ? [] : '', edited: new Date().toISOString() });
    let v: any = g;
    if (f.t === 'checkbox') v = g === yn[0];
    else if (f.t === 'ref') v = refValByLabel.get(g) ?? '';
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
        groupOf={groupOf}
        subOf={subOf}
        groupLabel={groupLabel}
        extraGroups={opts} groupOrder={opts.length ? opts : undefined}
        onOpen={onOpen}
        onMove={readOnly || f.derive ? undefined : move}
        img={img} />
    </>
  );
}

/**
 * Rows as a card per group (a team's designations, vendors' categories): each row can be marked (⭐ starred, 📌 pinned) to
 * come first in its group, right there; a row can be in several groups (`groupOf` gives a list), and one in none goes in `none`, last.
 */
const NO_EXTRA: string[] = [];
export function GroupedCards({ k, rows, extraGroups = NO_EXTRA, groupOf, groupLabel, groupExtra, none, mark, onOpen, img, onMove, badge, onReorder, subOf, subsOf, subLabel, groupOrder, nameOf }: {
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
  const foldedSet = useMemo(() => new Set(folds.folded), [folds.folded]);
  const isFolded = (key: string) => foldedSet.has(key);
  const [itemLimits, setItemLimits] = useState<Record<string, number>>({});
  const [subLimits, setSubLimits] = useState<Record<string, number>>({});
  const [cardLimit, setCardLimit] = useState(GROUP_CARDS_FIRST);
  const nameOfRow = (r: any) => (nameOf ? nameOf(r) : String(r.name ?? r.title ?? ''));
  const nameNow = useRef(nameOf);
  nameNow.current = nameOf;
  const subInRow = (r: any, grp?: string) => {
    const v = subOf ? String(subOf(r) || '').trim() : '';
    return v && (!subsOf || grp === undefined || subsOf(grp).includes(v)) ? v : '';
  };

  // One pass over `rows` builds every card's and sub-card's rows: never scan the whole list once per group.
  const data = useMemo(() => {
    const subsCache = new Map<string, { list: string[]; set: Set<string> }>();
    const subsOfEntry = (grp: string) => {
      let e = subsCache.get(grp);
      if (!e) { const list = subsOf ? subsOf(grp) || [] : []; e = { list, set: new Set(list) }; subsCache.set(grp, e); }
      return e;
    };
    const subInCached = (r: any, grp: string) => {
      const v = subOf ? String(subOf(r) || '').trim() : '';
      return v && (!subsOf || subsOfEntry(grp).set.has(v)) ? v : '';
    };
    const gOf = (r: any): string[] => { const v = ([] as string[]).concat(groupOf(r) || []).filter(Boolean); return v.length ? v : [none]; };
    const meta = new Map<any, { name: string; m: number; ord: number }>();
    const groupRows = new Map<string, any[]>();
    // grp -> sub ('' = directly in the card, outside any sub-card) -> rows
    const buckets = new Map<string, Map<string, any[]>>();
    const push = (map: Map<string, any>, key: string, r: any) => { const l = map.get(key); if (l) l.push(r); else map.set(key, [r]); };
    const nameOfR = (r: any) => (nameNow.current ? nameNow.current(r) : String(r.name ?? r.title ?? ''));
    for (const r of rows) {
      const groups = [...new Set(gOf(r))];
      meta.set(r, { name: nameOfR(r), m: mark ? (r[mark.field] ? 1 : 0) : 0, ord: onReorder ? (r.ord ?? 1e9) : 0 });
      for (const grp of groups) {
        push(groupRows, grp, r);
        let subs = buckets.get(grp);
        if (!subs) { subs = new Map(); buckets.set(grp, subs); }
        push(subs as Map<string, any>, subInCached(r, grp), r);
      }
    }
    const rankMap = new Map((groupOrder || []).map((x, i) => [x, i] as const));
    const rank = (x: string) => { const i = rankMap.get(x); return i === undefined ? 1e6 : i; };
    const groups = [...new Set([...groupRows.keys(), ...extraGroups])].sort((a, b) => Number(a === none) - Number(b === none) || rank(a) - rank(b) || textOrder.compare(a, b));
    const sortItems = (items: any[]) => items.sort((a, b) => {
      const ma = meta.get(a)!, mb = meta.get(b)!;
      return (mb.m - ma.m) || (ma.ord - mb.ord) || textOrder.compare(ma.name, mb.name);
    });
    const itemsIn = (grp: string, sub: string) => buckets.get(grp)?.get(sub) || [];
    const subNames = new Map<string, string[]>();
    for (const [grp, subs] of buckets) {
      if (!subOf || grp === none) { subNames.set(grp, []); continue; }
      const names = [...new Set([...subsOfEntry(grp).list, ...subs.keys()])].filter(Boolean).sort((a, b) => textOrder.compare(a, b));
      subNames.set(grp, names);
    }
    // pre-sort every bucket once, so folding / expanding / paging never re-sorts the whole list
    for (const subs of buckets.values()) for (const items of subs.values()) sortItems(items);
    return { groupRows, buckets, groups, subNames, itemsIn };
  }, [rows, groupOf, subOf, subsOf, none, mark, onReorder, extraGroups, groupOrder]);

  const rowById = useMemo(() => new Map(rows.map((r) => [String(r.id), r])), [rows]);
  const itemsForKey = (key: string) => {
    const { top, sub } = split(key);
    return data.itemsIn(top, subOf ? sub : '');
  };
  // a drop place: a card ("Food") or one of its sub-cards ("Food › Dairy")
  const split = (key: string) => { const i = subOf ? key.indexOf(GROUP_SEP) : -1; return i < 0 ? { top: key, sub: '' } : { top: key.slice(0, i), sub: key.slice(i + GROUP_SEP.length) }; };
  // every picked one goes (or just the one dragged); within its own group, it's put where it was dropped
  const sort = usePointerSort((_id, key, index, ids) => {
    const moved = ids.map((id) => rowById.get(id)).filter(Boolean) as any[];
    const { top, sub } = split(key);
    moved.forEach((r) => {
      if (!onMove) return;
      const v = ([] as string[]).concat(groupOf(r) || []).filter(Boolean);
      const inGrp = v.length ? v.includes(top) : top === none;
      if (!inGrp || (subOf && subInRow(r, top) !== sub)) onMove(r, top === none ? none : key);
    });
    if (onReorder) onReorder(placeManyIn(itemsForKey(key), moved, index));
  });
  const shownIdsOf = (visible: any[]) => visible.map((x) => String(x.id));
  const ph = (key: string, ids: string[], i: number) => (onMove && sort.showsAt(key, i, ids) ? <div key={'ph' + i} data-sort-ph className="goal-drop-ph in-list" aria-hidden="true">Drop here</div> : null);
  // a card's (or sub-card's) rows, with the placeholder where a dragged one would land; only a page drawn at a time
  const list = (key: string, items: any[]) => {
    const limit = itemLimits[key] ?? GROUP_ITEMS_FIRST;
    const visible = limit < items.length ? items.slice(0, limit) : items;
    const ids = onMove ? shownIdsOf(visible) : [];
    return (
      <>
        {visible.map((r, i) => (
          <Fragment key={r.id}>
            {ph(key, ids, i)}
            <div className={'role-p' + (mark && r[mark.field] ? ' starred' : '') + (onMove ? ' sortable' : '') + (sort.dragging === String(r.id) ? ' dragging' : '')} {...(onMove ? sort.item(String(r.id), key, i) : {})}>
              {mark ? <button type="button" className="x role-star" aria-pressed={!!r[mark.field]} aria-label={`${r[mark.field] ? 'Un' + mark.word.toLowerCase() : mark.word} ${nameOfRow(r)}`} title={r[mark.field] ? mark.done || `${mark.word}ned` : mark.word} onClick={() => { const now = new Date().toISOString(); const turningOn = !r[mark.field]; if (turningOn && mark.single) for (const s of rows) if (s.id !== r.id && s[mark.field]) patch(k, s.id, { [mark.field]: false, edited: now }); patch(k, r.id, { [mark.field]: turningOn, edited: now }); }}>{r[mark.field] ? mark.on : mark.off}</button> : null}
              <button type="button" className="role-n withpic" onClick={() => onOpen(r)} title="Open">{img(r)}<span>{nameOfRow(r)}</span></button>{badge?.(r)}{onMove ? sort.pickBtn(String(r.id), nameOfRow(r)) : null}
            </div>
          </Fragment>
        ))}
        {ph(key, ids, visible.length)}
        {items.length > visible.length ? (
          <p className="mu role-more" style={{ margin: '6px 0', textAlign: 'center' }}>
            Showing {visible.length.toLocaleString('en-IN')} of {items.length.toLocaleString('en-IN')}{' '}
            <button type="button" className="fclear" onClick={() => setItemLimits((cur) => ({ ...cur, [key]: (cur[key] ?? GROUP_ITEMS_FIRST) + GROUP_ITEMS_STEP }))}>Show more</button>
          </p>
        ) : null}
      </>
    );
  };
  const foldKeys = useMemo(() => data.groups.flatMap((grp) => [`grp:${k}:${grp}`, ...(subOf && grp !== none ? (data.subNames.get(grp) || []).map((sub) => `grp:${k}:${grp}${GROUP_SEP}${sub}`) : [])]), [data, subOf, k]);
  const shownGroups = cardLimit < data.groups.length ? data.groups.slice(0, cardLimit) : data.groups;
  return (
    <>
    <FoldAllBar keys={foldKeys} />
    {onMove ? sort.pickBar : null}
    {/* a budget item's whole name shows, wrapping, not cut off with … */}
    <div className={'roles' + (k === 'bud' ? ' roles-wrap' : '')}>
      {shownGroups.map((grp) => {
        const all = data.groupRows.get(grp) || [];
        const items = data.itemsIn(grp, '');
        const marked = mark ? all.filter((r) => r[mark.field]).length : 0;
        const subs = subOf && grp !== none ? (data.subNames.get(grp) || []) : [];
        const subLimit = subLimits[grp] ?? GROUP_SUBS_FIRST;
        const shownSubs = subLimit < subs.length ? subs.slice(0, subLimit) : subs;
        return (
          <section key={grp} className={'card role-c' + (onMove && sort.dragging && sort.at?.group === grp ? ' drop-into' : '')} {...(onMove ? sort.zone(grp, items.length) : {})}>
            <h4><FoldBtn folded={isFolded(`grp:${k}:${grp}`)} onFlip={() => folds.flip(`grp:${k}:${grp}`)} label={grp} />{grp === none ? <span className="mu">{grp}</span> : groupLabel ? groupLabel(grp, all) : grp} <small className="mu">{all.length}{marked && mark ? ` · ${mark.on} ${marked}` : ''}</small></h4>
            {isFolded(`grp:${k}:${grp}`) ? null : <>
            {groupExtra?.(grp)}
            {list(grp, items)}
            {shownSubs.map((sub) => {
              const key = `${grp}${GROUP_SEP}${sub}`, its = data.itemsIn(grp, sub);
              return (
                <div key={sub} className={'role-sub' + (onMove && sort.dragging && sort.at?.group === key ? ' drop-into' : '')} {...(onMove ? sort.zone(key, its.length) : {})}>
                  <h5><FoldBtn folded={isFolded(`grp:${k}:${key}`)} onFlip={() => folds.flip(`grp:${k}:${key}`)} label={sub} />{subLabel ? subLabel(sub, grp) : sub} <small className="mu">{its.length}</small></h5>
                  {isFolded(`grp:${k}:${key}`) ? null : its.length || (onMove && sort.dragging && sort.at?.group === key) ? list(key, its) : <small className="mu role-sub-empty">Nothing here</small>}
                </div>
              );
            })}
            {subs.length > shownSubs.length ? (
              <p className="mu" style={{ margin: '6px 0', textAlign: 'center' }}>
                <button type="button" className="fclear" onClick={() => setSubLimits((cur) => ({ ...cur, [grp]: (cur[grp] ?? GROUP_SUBS_FIRST) + GROUP_SUBS_STEP }))}>Show more sub-groups ({subs.length - shownSubs.length})</button>
              </p>
            ) : null}
            </>}
          </section>
        );
      })}
    </div>
    {data.groups.length > shownGroups.length ? (
      <p className="mu" style={{ textAlign: 'center' }}>
        Showing {shownGroups.length} of {data.groups.length.toLocaleString('en-IN')} groups{' '}
        <button type="button" className="fclear" onClick={() => setCardLimit((n) => n + GROUP_CARDS_STEP)}>Show more groups</button>
      </p>
    ) : null}
    </>
  );
}
