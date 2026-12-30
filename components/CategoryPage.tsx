'use client';
import { useEffect, useState } from 'react';
import { Crud } from './Crud';
import { Stat, Stats } from './ui';
import { useStore } from '@/lib/store';
import { C, lifeAreaFields, PRODCAT_KEY } from '@/lib/config';

/*
 * 🗂️ A category as a page: everything filed under one life area, product category, finance or business category,
 * a list for each kind of item (only those with something in it), each editable as usual — and adding there starts in it.
 */
// always: listed even when empty (so one can be added there); match: its own test instead of `field` (e.g. through a link)
// cols: the columns its table shows (the rest stay in its form and cards), so a section doesn't run wide
export type CatGroup = { k: string; label: string; field: string | string[]; defaults?: Record<string, string>; always?: boolean; cols?: string[]; match?: (r: any, name: string, list: (k: string) => any[]) => boolean };

const norm = (v: any) => String(v ?? '').trim().toLowerCase();
/** Whether a value is this category or one of its subs ("Diet" takes "Diet › Grocery"). */
export const inCat = (v: any, name: string) => ([] as any[]).concat(v ?? []).some((x) => { const a = norm(x), b = norm(name); return !!b && (a === b || a.startsWith(b + ' › ')); });
const matches = (r: any, g: CatGroup, name: string, list: (k: string) => any[]) => (g.match ? g.match(r, name, list) : ([] as string[]).concat(g.field).some((f) => inCat(r?.[f], name)));

// what each kind of item is called on a category's page
const LABEL: Record<string, string> = {
  todo: '✅ Tasks', hab: '🔁 Habits', sch: '🗓️ Current schedule', schi: '✨ Ideal schedule', goal: '🏔️ Goals', tt: '⏱️ Time tracked', word: '🔤 Words',
  qt: '💬 Quotes', idea: '💡 Ideas', bud: '🎯 Budget items', exp: '💸 Expenses', ven: '🏪 Vendors', shop: '🛒 Shopping', fb: '💬 Feedback', bug: '🐞 Bugs',
};

/** 🧭 a life area: every list that's filed by life area. */
export const lifeAreaGroups = (): CatGroup[] => {
  const by = new Map<string, string[]>();
  lifeAreaFields().forEach(([k, n]) => by.set(k, [...(by.get(k) || []), n]));
  return [...by].filter(([k]) => LABEL[k]).map(([k, fields]) => ({ k, label: LABEL[k], field: fields }));
};
/**
 * 🧩 a business area as a page: its 👥 Team, 🏪 Vendors, 🏔️ Goals, ✅ To-dos, 🎯 Budget and 💸 Expenses, always (each can be
 * added to right there, starting in this area), then its habits, schedule, time tracked and ideas when it has any.
 * An expense counts when it's filed under the area, or its budget item is.
 */
export const workAreaGroups = (): CatGroup[] => [
  { k: 'con', label: '👥 Team', field: 'wcat', always: true, defaults: { side: 'Professional' }, cols: ['name', 'photo', 'desig', 'teamStatus', 'phone', 'email'] },
  { k: 'ven', label: '🏪 Vendors', field: 'wcat', always: true, defaults: { share: 'Work' }, cols: ['name', 'logo', 'vcat', 'bnature', 'phone', 'web'] },
  { k: 'goal', label: '🏔️ Goals', field: 'wcat', always: true, defaults: { kind: 'Goal', share: 'Work', area: 'Work' }, cols: ['title', 'horizon', 'by', 'status'] },
  { k: 'todo', label: '✅ To-dos', field: 'wcat', always: true, defaults: { cat: 'Work', share: 'Work' }, cols: ['text', 'due', 'dueT', 'status', 'deleg'] },
  { k: 'bud', label: '🎯 Budget', field: 'wcat', always: true, defaults: { share: 'Work' }, cols: ['name', 'photo', 'rec', 'cur', 'lim'] },
  { k: 'exp', label: LABEL.exp, field: 'wcat', always: true, defaults: { share: 'Work' }, cols: ['desc', 'date', 'amt', 'pay', 'merch'],
    match: (r, name, list) => inCat(r?.wcat, name) || (!!r?.bud && inCat(list('bud').find((b: any) => String(b.id) === String(r.bud))?.wcat, name)) },
  ...(['hab', 'sch', 'schi', 'tt', 'idea'] as const).map((k) => ({ k, label: LABEL[k], field: 'wcat', defaults: k === 'idea' ? { area: 'Work' } : { cat: 'Work' },
    cols: { hab: ['name', 'rec', 'from', 'to'], sch: ['title', 'rec', 'from', 'to'], schi: ['title', 'rec', 'from', 'to'], tt: ['date', 'task', 'start', 'end', 'mins'], idea: ['title', 'date', 'status'] }[k] })),
];
/** 🛍️ a product category: budget items and expenses. */
export const productGroups = (): CatGroup[] => [{ k: 'bud', label: LABEL.bud, field: 'pcatg' }, { k: 'exp', label: LABEL.exp, field: 'pcatg' }, { k: 'ven', label: LABEL.ven, field: 'pcatg' }];
/** 🏷️ a finance category (personal or business): expenses, budget items and vendors. */
// budget first, then expenses (then vendors)
export const financeGroups = (): CatGroup[] => [{ k: 'bud', label: LABEL.bud, field: ['cat', 'catWork'] }, { k: 'exp', label: LABEL.exp, field: 'cat' }, { k: 'ven', label: LABEL.ven, field: 'vcat' }];

export function CategoryPage({ cat, kind, groups, onBack }: { cat: any; kind: string; groups: CatGroup[]; onBack: () => void }) {
  const { list } = useStore();
  const name = String(cat?.name || '');
  const scope = String(cat?.scope || '');
  const inScope = (r: any) => !scope || ([] as any[]).concat(r.biz || []).map(String).includes(scope);
  const filled = groups.map((g) => ({ g, n: list(g.k).filter((r: any) => inScope(r) && matches(r, g, name, list)).length }));
  const shown = filled.filter((x) => x.n || x.g.always);
  // ▾ / ▸ each section folds; ⊟ Collapse all / ⊞ Expand all (remembered in this browser for every category page)
  const [shut, setShutState] = useState<Set<string>>(new Set());
  useEffect(() => { try { setShutState(new Set(JSON.parse(localStorage.getItem('lifemgr-catpage-shut') || '[]'))); } catch {} }, []);
  const setShut = (n: Set<string>) => { setShutState(n); try { localStorage.setItem('lifemgr-catpage-shut', JSON.stringify([...n])); } catch {} };
  const flip = (k: string) => { const n = new Set(shut); if (n.has(k)) n.delete(k); else n.add(k); setShut(n); };
  const allShut = shown.length > 0 && shown.every(({ g }) => shut.has(g.k));
  return (
    <div className="catpage">
      <div className="catpage-h">
        <button type="button" className="fclear" onClick={onBack}>← Back</button>
        <h2>{cat?.icon ? cat.icon + ' ' : ''}{name}</h2>
        <span className="mu">{kind}</span>
        {shown.length > 1 ? (allShut
          ? <button type="button" className="fclear" style={{ marginLeft: 'auto' }} onClick={() => setShut(new Set())}>⊞ Expand all</button>
          : <button type="button" className="fclear" style={{ marginLeft: 'auto' }} onClick={() => setShut(new Set(shown.map(({ g }) => g.k)))}>⊟ Collapse all</button>) : null}
      </div>
      {shown.length ? <Stats>{shown.map(({ g, n }) => <Stat key={g.k} l={g.label} v={String(n)} />)}</Stats> : <p className="mu">Nothing is filed under {name} yet.</p>}
      {/* jump to a section */}
      {shown.length > 3 ? <div className="catpage-nav" role="navigation" aria-label="Sections">{shown.map(({ g, n }) => <a key={g.k} href={`#cat-${g.k}`} className="tag" onClick={() => { if (shut.has(g.k)) flip(g.k); }}>{g.label} ({n})</a>)}</div> : null}
      {shown.map(({ g, n }) => {
        const first = ([] as string[]).concat(g.field)[0];
        return (
          <section key={g.k} id={`cat-${g.k}`} className="catpage-sec">
            <h3><button type="button" className="catpage-fold" aria-expanded={!shut.has(g.k)} onClick={() => flip(g.k)} title={shut.has(g.k) ? 'Show this section' : 'Hide this section'}>{shut.has(g.k) ? '▸' : '▾'} {g.label} <span className="mu">({n})</span></button></h3>
            {/* the usual list, just this category's; one added here starts in it */}
            {shut.has(g.k) ? null : <Crud k={g.k} filter={(r: any) => inScope(r) && matches(r, g, name, list)} editable freeze photoInTitle={g.k === 'idea' ? true : undefined}
              tableHide={g.cols ? (C[g.k]?.f || []).map((f) => f.n).filter((n) => !g.cols!.includes(n)) : undefined}
              defaults={{ ...g.defaults, ...(scope ? { share: 'Work', biz: [scope] } : {}), [first]: name }}
              empty={`Nothing in ${name} yet: ＋ add one here and it’s filed under ${name}.`} />}
          </section>
        );
      })}
    </div>
  );
}

/** ↗ Open, beside a category's ✏️ and ✕. */
export const openBtn = (open: (c: any) => void) => (c: any) => <button type="button" className="x" title="Open its page: everything filed under it" aria-label={`Open ${c.name}`} onClick={() => open(c)}>↗</button>;
export { PRODCAT_KEY };
