'use client';
import { createPortal } from 'react-dom';
import { createContext, FormEvent, Fragment, InputHTMLAttributes, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ASK_FIRST, C, COUNTRY_CODES, delegName, Field, inScope, LEARNING_RESOURCES, monthlyLabel, workDefaults } from '@/lib/config';
import { splitLinks } from '@/lib/links';

/** A select's option values, grouped ones ({ g, o }) as "Group › Option" (as they're saved). */
const optValues = (o: any[]): string[] => o.flatMap((x: any) => (typeof x === 'string' ? [x] : [...(x.self ? [x.g] : []), ...(x.o || []).map((y: string) => `${x.g} › ${y}`)]));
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
import { SearchPick, budIdsOf, checkItems, createdAt, createdIso, editedAt, fieldVal, fmtMinsShort, fromBudget, linkables, linkedItems, nameOrder, refExtras, safeText, textOrder } from '../Crud';

// ↕ Sorting, column order, filters (the filter bar) and the Kanban board — split out of Crud.tsx
export function sortRows(by: string, a: any, b: any, nameOf: (r: any) => any, amt: (r: any) => number) {
  const name = (r: any) => String(nameOf(r) ?? '');
  switch (by) {
    case 'amt-high': return amt(b) - amt(a);
    case 'amt-low': return amt(a) - amt(b);
    case 'az': return nameOrder.compare(name(a), name(b));
    case 'za': return nameOrder.compare(name(b), name(a));
    case 'created-new': return createdAt(b) - createdAt(a);
    case 'created-old': return createdAt(a) - createdAt(b);
    case 'edited-new': return editedAt(b) - editedAt(a);
    case 'edited-old': return editedAt(a) - editedAt(b);
    default: return 0;
  }
}

/* ---------- Filters ---------- */

// field types that get their own dropdown in the filter bar
/**
 * A table's columns in a chosen order: its fields in sequence, and which extra columns follow each field.
 * Listed items take their place, '*' takes everything not listed, and anything not listed goes last when there's no '*'.
 */
export function orderColumns<F extends { n: string }, X extends { l: string }>(fields: F[], extras: X[], order: string[]) {
  const f = new Map(fields.map((x) => [x.n, x])), x = new Map(extras.map((e) => [e.l, e]));
  const listed = new Set(order);
  const rest = [...fields.filter((a) => !listed.has(a.n)), ...extras.filter((e) => !listed.has(e.l))];
  const seq: (F | X)[] = order.flatMap((o) => (o === '*' ? rest : [f.get(o) ?? x.get(o)].filter(Boolean) as (F | X)[]));
  if (!listed.has('*')) seq.push(...rest);
  const cols: F[] = [], after = new Map<string, X[]>();
  seq.forEach((c) => {
    if ('n' in c) { cols.push(c); return; }
    const last = cols[cols.length - 1]?.n ?? '';
    after.set(last, [...(after.get(last) || []), c]);
  });
  return { cols, after };
}

export const PICK_TYPES = ['select', 'ref', 'combo', 'multi', 'tags', 'chips', 'checkbox'];
export const SEARCH_SKIP = ['file', 'password', 'checkbox'];
// the row's name field (e.g. an expense name searched from budgets) is left to the search box: names are mostly unique
export const pickFields = (fields: Field[]) => {
  const title = fields.find((f) => !f.t || f.t === 'text' || f.t === 'combo');
  // plain text fields too when they ask for a filter (e.g. a login's username)
  return fields.filter((f) => f !== title && (PICK_TYPES.includes(f.t || 'text') || f.ranges || (f.filter && f.t !== 'password')));
};
// the main date of a row (expenses, income, events…), not birthdays and other optional dates
export const mainDate = (fields: Field[]) => fields.find((f) => f.t === 'date' && !f.blank);

/** Values a row has for a field; "Diet › Grocery" also counts as "Diet" so picking a main category matches its subs. */
/** A total's heading: the field's name without its explanation or a repeated "Total". */
export const totalLabel = (l: string) => { const t = l.replace(/\s*\(.*\)\s*$/, '').replace(/^total\s+/i, ''); return t[0].toUpperCase() + t.slice(1); };
const condList = (v: [string, string[]] | [string, string[]][]): [string, string[]][] => (
  Array.isArray(v[0]) ? (v as [string, string[]][]) : [v as [string, string[]]]
);

/** Whether answers hide a question: any hideWhen holds, or it has showWhen conditions and none of them does. */
export function isHiddenBy(f: Pick<Field, 'hideWhen' | 'showWhen'>, holds: (c: [string, string[]]) => boolean) {
  if (f.hideWhen && condList(f.hideWhen).some(holds)) return true;
  if (!f.showWhen) return false;
  return !condList(f.showWhen).some(holds);
}
export const UNASSIGNED = 'Unassigned';
export const isBlank = (v: any) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
/** Whether a question applies to a row at all: one that only follows certain answers (a weekly item's days) isn't "unassigned" on the others. */
/** A show / hide value: as it is, or "~pattern" for any value that matches (e.g. '~diet|food' for food categories). */
export const valIn = (vals: string[], x: string) => vals.includes(x) || vals.some((p) => p.startsWith('~') && new RegExp(p.slice(1), 'i').test(x));
export function fieldApplies(f: Field, r: any) {
  if (f.onlyIf && !f.onlyIf(r)) return false;
  const holds = ([dep, vals]: [string, string[]]) => {
    const got = ([] as any[]).concat(r[dep] ?? []).map(String).filter((x) => x && x !== 'false');
    return vals.includes('*') || vals.includes('on') ? got.length > 0 : got.some((x) => valIn(vals, x));
  };
  if (f.hideWhen && condList(f.hideWhen).some(holds)) return false;
  if (f.showWhen && !condList(f.showWhen).some(holds)) return false;
  return true;
}
/** A blank that's worth saying so: fields you fill in, not tick boxes, files or worked-out values. */
export const isUnassigned = (f: Field, r: any) => !['checkbox', 'file', 'password', 'checklist'].includes(f.t || '') && !f.derive && !f.mask && !f.quiet && fieldApplies(f, r) && isBlank(fieldVal(f, r));

export const valuesOf = (f: Field, r: any, list?: (key: string) => any[]): string[] => {
  const v = fieldVal(f, r, list);
  if (f.t === 'checkbox') return [v ? 'Yes' : 'No'];
  if (isUnassigned(f, r)) return [UNASSIGNED];
  if (v === undefined || v === null || v === '') return [];
  // a number filtered by ranges (e.g. length) counts as the range it falls in
  if (f.ranges) { const r = f.ranges.find(([, lo, hi]) => +v >= lo && +v < hi); return r ? [r[0]] : []; }
  // 'links': each picked item ("ven:12"), without an amount kept after an @
  if (f.t === 'links' && f.legacyLinkNames && list) return linkedItems(f, v, list).map((item) => item.key);
  if (f.t === 'links') return ([] as any[]).concat(v).map((x) => String(x).split('@')[0]);
  if (f.refIds && list) return f.refIds(list, v);
  if (Array.isArray(v)) return v.map(String);
  const s = String(v);
  return s.includes(' › ') ? [s, s.split(' › ')[0]] : [s];
};

/** A 'ref' value's label: an extra choice's, or the picked row's (blank when it's gone). */
export const refLabel = (f: Field, list: (k: string) => any[], v: any): string => {
  const e = refExtras(f, list).find(([x]) => x === String(v));
  if (e) return String(e[1]);
  const x = list(f.ref!).find((y: any) => String(y.id) === String(v));
  return x ? (f.rl ? String(f.rl(x)) : String(x.id)) : '';
};
/** A field's value as plain text / number for a spreadsheet: picked rows by their name, ticks as Yes / No, lists joined. */
export const exportCell = (f: Field, r: any, list: (k: string) => any[]): string | number => {
  const v = fieldVal(f, r);
  if (f.t === 'checkbox') return f.yn ? f.yn[v ? 0 : 1] : v ? 'Yes' : 'No';
  if (v === undefined || v === null || v === '') return '';
  if (f.t === 'ref') return (f.refIds?.(list, v) ?? ([] as any[]).concat(v)).map((x) => refLabel(f, list, x)).filter(Boolean).join(', ');
  if (f.t === 'links' && f.legacyLinkNames) return linkedItems(f, v, list).map((item) => item.name).join(', ');
  if (f.t === 'number') return +v || 0;
  // a checklist (e.g. sub-activities): one per line, ticked ✓ / missed ✕, a sub-item indented
  if (f.t === 'checklist') { const items = checkItems(v), buds = items.some((x) => budIdsOf(x).length) ? linkables(list) : []; return items.map((x) => `${x.s ? '   ↳ ' : ''}${x.d ? '✓' : x.x ? '✕' : '☐'} ${fromBudget(x, buds).t}${+x.m! > 0 ? ` (${fmtMinsShort(+x.m!)})` : ''}`).join('\n'); }
  if (Array.isArray(v)) return v.map(safeText).join(', ');
  return String(v);
};

/** Whether a row's values pass one dropdown: "is" the picked value, or with `not`, anything else. */
export const passesPick = (vals: string[], picked: string, not: boolean, any?: string) => (not ? !vals.includes(picked) : vals.includes(picked) || (!!any && vals.includes(any)));
export const NOT = '__not_';
// a filter with more choices than this is a type-to-search box rather than a giant <select> (tens of thousands of options freeze the page)
const FILTER_SEARCH_FROM = 200;
// a category with sub-categories (`split`) filters by each in turn: its sub-category's filter is kept under this key
export const SUBK = '__sub';
export const filterCount = (flt: Record<string, string>) => Object.entries(flt).filter(([k, v]) => v && !k.startsWith(NOT)).length;

// the filters' Name box: how it matches is kept with the "is not"s, so it isn't counted as a filter of its own
export const NAME_HOW = NOT + '__name';
export const NAME_MATCH: [string, string][] = [['', 'contains'], ['is', 'is'], ['start', 'starts with'], ['end', 'ends with'], ['!', 'does not contain'], ['!start', 'does not start with'], ['!end', 'does not end with']];
export function nameMatches(value: string, text: string, how = '') {
  const v = value.toLowerCase(), x = text.trim().toLowerCase(), way = how.replace('!', '');
  const hit = way === 'is' ? v.trim() === x : way === 'start' ? v.startsWith(x) : way === 'end' ? v.endsWith(x) : v.includes(x);
  return how.startsWith('!') ? !hit : hit;
}

export function applyFilters(fields: Field[], rows: any[], flt: Record<string, string>, list: (k: string) => any[], done: boolean, nameF?: Field) {
  const q = (flt.__q || '').trim().toLowerCase();
  const nameText = nameF ? (flt.__name || '').trim() : '';
  const d = mainDate(fields);
  const activePicks = pickFields(fields).filter((f) => flt[f.n] || (f.split && flt[f.n + SUBK]));
  const searchFields = q ? fields.filter((f) => !SEARCH_SKIP.includes(f.t || 'text') && !f.mask) : [];
  const stampFilters = ['__c', '__e'].filter((key) => flt[key + 'f'] || flt[key + 't']);
  const references = new Map<Field, Map<string, any>>();
  const extras = new Map<Field, Map<string, string>>();
  const searchRefLabel = (f: Field, value: any) => {
    const id = String(value);
    if (!id) return '';
    let extra = extras.get(f);
    if (!extra) {
      extra = new Map(refExtras(f, list).map(([id, label]) => [id, String(label)]));
      extras.set(f, extra);
    }
    if (extra.has(id)) return extra.get(id)!;
    let index = references.get(f);
    if (!index) {
      index = new Map();
      for (const row of list(f.ref!)) {
        if (!index.has(String(row.id))) index.set(String(row.id), row);
      }
      references.set(f, index);
    }
    const row = index.get(id);
    return row ? String(f.rl ? f.rl(row) : row.id) : '';
  };
  if (!q && !nameText && !activePicks.length && !stampFilters.length && !(d && (flt.__from || flt.__to)) && !(done && flt.__done)) return rows.slice();
  return rows.filter((r) => {
    for (const f of activePicks) {
      if (f.t === 'phone' && flt[f.n]) {
        const query = flt[f.n].replace(/\D/g, '');
        const number = String(fieldVal(f, r) || '');
        const full = number ? `${r[f.cc || 'cc'] || ''}${number}`.replace(/\D/g, '') : '';
        const matches = !!query && full.includes(query);
        if (matches === !!flt[NOT + f.n]) return false;
      } else if (flt[f.n] && !passesPick(valuesOf(f, r, list), flt[f.n], !!flt[NOT + f.n], f.any)) return false;
      if (f.split && flt[f.n + SUBK] && !passesPick(valuesOf(f, r, list), flt[f.n + SUBK], !!flt[NOT + f.n + SUBK])) return false;
    }
    // 🆕 added on / ✏️ edited on (from – to), on lists that offer them
    for (const key of stampFilters) {
      const from = flt[key + 'f'], to = flt[key + 't'];
      const at = stampDay(key === '__e' && r.edited ? r.edited : createdIso(r));
      const inside = !!at && (!from || at >= from) && (!to || at <= to);
      if (inside === !!flt[NOT + key]) return false;
    }
    if (d && (flt.__from || flt.__to)) {
      const at = String(r[d.n] || '');
      const inside = (!flt.__from || at >= flt.__from) && (!flt.__to || at <= flt.__to);
      if (inside === !!flt[NOT + '__date']) return false;
    }
    if (done && flt.__done) if (((flt.__done === 'done') === !!r.done) === !!flt[NOT + '__done']) return false;
    if (nameText && !nameMatches(String(fieldVal(nameF!, r) ?? ''), nameText, flt[NAME_HOW])) return false;
    if (q) {
      // build one string per row (not an array per field per row): 60k+ rows are searched on each search box keystroke
      let hay = '';
      for (const f of searchFields) {
        let piece: string;
        if (f.t === 'ref') {
          const rv = r[f.n];
          piece = rv == null || rv === '' ? '' : (Array.isArray(rv) ? rv : [rv]).map((v) => searchRefLabel(f, v)).join(' ');
        } else if (f.t === 'checklist') piece = checkItems(r[f.n]).map((x) => x.t).join(' ');
        else if (f.t === 'links') piece = linkedItems(f, r[f.n], list).map((x) => x.name).join(' ');
        else { const v = fieldVal(f, r); piece = v == null || v === '' ? '' : Array.isArray(v) ? v.join(' ') : String(v); }
        if (piece) hay += (hay ? ' ' : '') + piece;
      }
      if (hay.toLowerCase().includes(q) === !!flt[NOT + '__q']) return false;
    }
    return true;
  });
}

/** Search box, one dropdown per field with choices, a date range and open/done, built from the list's own fields. */
/** The day (this device's) of a created / edited stamp, YYYY-MM-DD. */
export const stampDay = (iso: any) => { if (!iso) return ''; const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function FilterBar({ fields, rows, flt, setFlt, shown, done, total, nameF, stamps }: { fields: Field[]; rows: any[]; flt: Record<string, string>; setFlt: (f: Record<string, string>) => void; shown: number; done: boolean; total?: ReactNode; nameF?: Field; stamps?: boolean }) {
  const { list } = useStore();
  const set = (key: string, v: string) => setFlt({ ...flt, [key]: v });
  const d = mainDate(fields);
  const active = filterCount(flt) > 0;
  const pick = (n: string, v: string) => setFlt({ ...flt, [n]: v });
  // every filter can be turned around: it's there from the start, and does nothing until the filter has a value
  const isNot = (key: string, l: string, yes = 'is', no = 'is not') => (
    <select value={flt[NOT + key] || ''} onChange={(e) => set(NOT + key, e.target.value)} aria-label={`${l}: ${yes} or ${no}`} title={l} className={flt[NOT + key] ? 'set fnot' : 'fnot'}>
      <option value="">{yes}</option>
      <option value="1">{no}</option>
    </select>
  );
  // Option lists and their labels depend on the rows and fields, NOT on what is being typed in a filter box.
  // Build them once per rows change (and look linked rows up in a Map, never one full scan per option) so opening
  // Filter or typing in its boxes stays instant on a 60k-word list.
  const listNow = useRef(list);
  listNow.current = list;
  const pickBase = useMemo(() => { const list = listNow.current; return pickFields(fields).map((f) => {
    const valsSet = new Set<string>();
    if (f.t === 'checkbox') { valsSet.add('Yes'); valsSet.add('No'); }
    else if (f.ranges) { for (const [l] of f.ranges) valsSet.add(l); }
    else {
      // a dropdown that's always shown also lists a select's own choices, in their order
      if (f.filter && (f.t === 'select' || f.t === 'multi' || f.t === 'combo') && f.o) for (const v of optValues(f.o)) valsSet.add(v);
      for (const r of rows) for (const v of valuesOf(f, r, list)) valsSet.add(v);
    }
    const vals = f.t === 'checkbox' ? ['Yes', 'No'] : [...valsSet];
    let refLabels: Map<string, string> | null = null;
    if (f.t === 'ref') {
      refLabels = new Map();
      for (const [eid, el] of refExtras(f, list)) refLabels.set(eid, String(el));
      for (const x of list(f.ref!)) {
        const id = String(x.id);
        if (!refLabels.has(id)) refLabels.set(id, f.rl ? String(f.rl(x)) : id);
      }
    }
    const label = (v: string): string => {
      if (f.t === 'checkbox') return f.yn ? f.yn[v === 'Yes' ? 0 : 1] : v;
      if (f.vic) { const i = f.vic(list, v); return i ? `${i} ${v}` : v; }
      if (f.t === 'links') return linkedItems(f, v, list)[0]?.name || v;
      if (f.t !== 'ref') return v;
      return refLabels!.get(v) ?? v;
    };
    const unassignedLast = (a: [string, string], b: [string, string]) => Number(a[0] === UNASSIGNED) - Number(b[0] === UNASSIGNED);
    const baseOpts = vals.map((v): [string, string] => [v, label(v)]);
    if (f.t !== 'checkbox' && !f.ranges && !(f.filter && (f.t === 'select' || (f.t === 'multi' && f.o)))) baseOpts.sort((a, b) => unassignedLast(a, b) || textOrder.compare(a[1], b[1]));
    else baseOpts.sort(unassignedLast);
    const searchOpts = baseOpts.length > FILTER_SEARCH_FROM || f.n === 'merch' ? baseOpts.map(([v, l]) => ({ v, l })) : [];
    return { f, baseOpts, searchOpts };
  }); }, [fields, rows]);
  const picks = pickBase
    .map(({ f, baseOpts, searchOpts }) => {
      // a category with sub-categories: its own dropdown lists the main ones, and a second one their subs
      let opts = baseOpts, subs: string[][] | null = null;
      if (f.split) {
        const main = flt[f.n] && !flt[NOT + f.n] ? flt[f.n] : '';
        subs = baseOpts.filter(([v]) => v.includes(' › ') && (!main || v.startsWith(main + ' › '))).map(([v, l]) => [v, main ? (f.vic?.(list, v) ? `${f.vic(list, v)} ` : '') + v.split(' › ').slice(1).join(' › ') : l]);
        opts = baseOpts.filter(([v]) => !v.includes(' › ') || v === flt[f.n]);
        subs.sort((a, b) => textOrder.compare(a[1], b[1]));
      }
      return { f, opts, subs, searchOpts };
    })
    // a dropdown only helps when rows differ on that field (keep it if it's in use)
    .filter(({ f, opts, subs }) => (f.t === 'phone' && f.filter) || opts.length > 1 || flt[f.n] || f.t === 'checkbox' || (f.filter && opts.length > 0) || (subs?.length ?? 0) > 1 || !!flt[f.n + SUBK]);
  return (
    <div className="ffilters" role="search">
      {nameF ? (
        <div className="fone fsearch fname"><small>{nameF.ic ? nameF.ic + ' ' : ''}{nameF.l}</small><span className={'fpick' + (flt.__name ? ' on' : '')}>
          <select value={flt[NAME_HOW] || ''} onChange={(e) => set(NAME_HOW, e.target.value)} aria-label={`${nameF.l}: how to match`} className={'fnot' + (flt[NAME_HOW] ? ' set' : '')}>
            {NAME_MATCH.filter(([value]) => value !== 'is' || nameF.n === 'word').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input type="search" value={flt.__name || ''} onChange={(e) => set('__name', e.target.value)} aria-label={`Filter by ${nameF.l}`} />
        </span></div>
      ) : null}
      {picks.map(({ f, opts, subs, searchOpts }) => (
        <Fragment key={f.n}>
        <div className="fone"><small>{f.ic ? f.ic + ' ' : ''}{f.l}</small><span className={'fpick' + (flt[f.n] ? ' on' : '') + (flt[f.n] && flt[NOT + f.n] ? ' not' : '')}>
          {isNot(f.n, f.l, f.t === 'phone' ? 'contains' : 'is', f.t === 'phone' ? 'does not contain' : 'is not')}
          {f.t === 'phone' ? <input type="search" inputMode="tel" value={flt[f.n] || ''} onChange={(e) => pick(f.n, e.target.value)} aria-label={`Filter by ${f.l}`} placeholder="Search number…" /> : f.n === 'merch' || (opts.length > FILTER_SEARCH_FROM && !f.split) ? <SearchPick
            opts={f.split || !searchOpts.length ? opts.map(([v, l]) => ({ v, l })) : searchOpts}
            value={flt[f.n] || ''} onPick={(v) => pick(f.n, v)}
            none="All" label={`Filter by ${f.l}`} className={flt[f.n] ? 'set' : undefined}
          /> : (
          <select data-cost-type={f.n === 'ctype' ? '' : undefined} data-season-filter={f.n === 'season' && f.search ? '' : undefined} data-respect={f.n === 'respect' ? '' : undefined} value={flt[f.n] || ''} onChange={(e) => (f.split ? setFlt({ ...flt, [f.n]: e.target.value, [f.n + SUBK]: '' }) : pick(f.n, e.target.value))} aria-label={`Filter by ${f.l}`} className={flt[f.n] ? 'set' : ''}>
            <option value="">All</option>
            {opts.map(([v, l]) => <option key={v} value={v} data-season={f.n === 'season' && f.search ? v : undefined}>{l}</option>)}
          </select>
          )}
        </span></div>
        {subs && (subs.length || flt[f.n + SUBK]) ? (
          <div className="fone"><small>🗂️ {f.split}</small><span className={'fpick' + (flt[f.n + SUBK] ? ' on' : '') + (flt[f.n + SUBK] && flt[NOT + f.n + SUBK] ? ' not' : '')}>
            {isNot(f.n + SUBK, f.split!)}
            <select value={flt[f.n + SUBK] || ''} onChange={(e) => pick(f.n + SUBK, e.target.value)} aria-label={`Filter by ${f.split}`} className={flt[f.n + SUBK] ? 'set' : ''}>
              <option value="">All</option>
              {subs.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </span></div>
        ) : null}
        </Fragment>
      ))}
      {done ? (
        <div className="fone"><small>☑️ Status</small><span className={'fpick' + (flt.__done ? ' on' : '') + (flt.__done && flt[NOT + '__done'] ? ' not' : '')}>
        {isNot('__done', 'Status')}
        <select value={flt.__done || ''} onChange={(e) => set('__done', e.target.value)} aria-label="Filter by done" className={flt.__done ? 'set' : ''}>
          <option value="">All</option>
          <option value="open">Open</option>
          <option value="done">Done</option>
        </select>
        </span></div>
      ) : null}
      {d ? (
        <div className="fone fwide"><small>{d.ic ? d.ic + ' ' : ''}{d.l}</small><span className={'fpick fdate' + (flt.__from || flt.__to ? ' on' : '') + ((flt.__from || flt.__to) && flt[NOT + '__date'] ? ' not' : '')}>
          {isNot('__date', d.l, 'in', 'not in')}
          <input type="date" value={flt.__from || ''} onChange={(e) => set('__from', e.target.value)} aria-label={`${d.l} from`} title={`${d.l} from`} />
          <span className="mu">to</span>
          <input type="date" value={flt.__to || ''} onChange={(e) => set('__to', e.target.value)} aria-label={`${d.l} to`} title={`${d.l} to`} />
        </span></div>
      ) : null}
      {stamps ? ([['__c', '🆕 Added on'], ['__e', '✏️ Edited on']] as const).map(([key, l]) => (
        <div key={key} className="fone fwide"><small>{l}</small><span className={'fpick fdate' + (flt[key + 'f'] || flt[key + 't'] ? ' on' : '') + ((flt[key + 'f'] || flt[key + 't']) && flt[NOT + key] ? ' not' : '')}>
          {isNot(key, l, 'in', 'not in')}
          <input type="date" value={flt[key + 'f'] || ''} onChange={(e) => set(key + 'f', e.target.value)} aria-label={`${l} from`} title={`${l} from`} />
          <span className="mu">to</span>
          <input type="date" value={flt[key + 't'] || ''} onChange={(e) => set(key + 't', e.target.value)} aria-label={`${l} to`} title={`${l} to`} />
        </span></div>
      )) : null}
      <div className="ffoot">
        <span className="mu fcount">{active ? `Showing ${shown} of ${rows.length}` : `${rows.length} ${t('items')}`}{total ? <> · {total}</> : null}</span>
        <button type="button" className="fclear" onClick={() => setFlt({})} disabled={!active} title="Clear search and all filters">✕ {t('Clear filters')}</button>
      </div>
    </div>
  );
}

/** A list's own view (a tree, a matrix, cards by group…), shown as one more choice next to Table, Gallery and List. */
export type OwnView = { id?: string; label: string; ic: string; first?: boolean; only?: boolean; showEmpty?: boolean; render: (rows: any[], act: { edit: (r: any) => void; remove: (r: any) => void; add: (defaults?: Record<string, string>) => void; picked: (r: any) => boolean; toggle: (r: any) => void }) => ReactNode };

/** A status's colour class, e.g. "s-in-progress" (Not started grey, In progress yellow, Completed green: see globals.css). */
export const statusCls = (v: any) => 's-' + String(v || 'Not started').toLowerCase().replace(/\s+/g, '-');

export function KanbanView({ rows, statuses, name, status = (r) => r.status || 'Not started', setStatus, renderCard, act, noStatus = 'Not set', addDefaults }: {
  rows: any[];
  statuses: string[];
  name: (r: any) => string;
  status?: (r: any) => string;
  setStatus: (r: any, status: string) => void;
  renderCard?: (r: any) => ReactNode;
  act: { edit: (r: any) => void; remove: (r: any) => void; add: (defaults?: Record<string, string>) => void };
  noStatus?: string;
  addDefaults?: Record<string, string>;
}) {
  const columns = [...statuses, ...(rows.some((r) => !statuses.includes(status(r))) ? [noStatus] : [])];
  const [dragId, setDragId] = useState<number | string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);
  return (
    <div className="kanban">
      {columns.map((column) => (
        <section
          className={'kanban-col' + (overColumn === column ? ' kanban-dragover' : '')}
          key={column}
          onDragOver={(e) => { if (dragId !== null) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOverColumn(column); } }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverColumn(null); }}
          onDrop={(e) => {
            e.preventDefault();
            const id = dragId ?? e.dataTransfer.getData('text/plain');
            const row = rows.find((r) => String(r.id) === String(id));
            if (row) setStatus(row, column === noStatus ? '' : column);
            setDragId(null);
            setOverColumn(null);
          }}
        >
          <div className={'kanban-head ' + statusCls(column)}>
            <h3>{column}</h3>
            <span>{rows.filter((r) => (column === noStatus ? !statuses.includes(status(r)) : status(r) === column)).length}</span>
          </div>
          <button type="button" className="kanban-add" onClick={() => act.add({ ...addDefaults, status: column === noStatus ? '' : column })}>＋ Add</button>
          <div className="kanban-cards">
            {rows.filter((r) => column === noStatus ? !statuses.includes(status(r)) : status(r) === column).map((r) => (
              <article
                className={'card kanban-card' + (String(dragId) === String(r.id) ? ' dragging' : '')}
                key={r.id}
                draggable
                onDragStart={(e) => {
                  setDragId(r.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(r.id));
                }}
                onDragEnd={() => { setDragId(null); setOverColumn(null); }}
              >
                {renderCard ? renderCard(r) : <b>{name(r)}</b>}
                <div className="kanban-actions">
                  <select aria-label={`Status for ${name(r)}`} value={status(r)} onChange={(e) => setStatus(r, e.target.value)}>
                    {!statuses.includes(status(r)) ? <option value={status(r)}>{status(r)}</option> : null}
                    {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <button type="button" className="x" title="Edit" onClick={() => act.edit(r)}>✏️</button>
                  <button type="button" className="x" title="Delete" onClick={() => act.remove(r)}>✕</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

