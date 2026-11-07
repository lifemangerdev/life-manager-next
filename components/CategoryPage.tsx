'use client';
import { Crud } from './Crud';
import { Stat, Stats } from './ui';
import { useStore } from '@/lib/store';
import { lifeAreaFields, PRODCAT_KEY } from '@/lib/config';

/*
 * 🗂️ A category as a page: everything filed under one life area, product category, finance or business category,
 * a list for each kind of item (only those with something in it), each editable as usual — and adding there starts in it.
 */
export type CatGroup = { k: string; label: string; field: string | string[]; defaults?: Record<string, string> };

const norm = (v: any) => String(v ?? '').trim().toLowerCase();
/** Whether a value is this category or one of its subs ("Diet" takes "Diet › Grocery"). */
export const inCat = (v: any, name: string) => ([] as any[]).concat(v ?? []).some((x) => { const a = norm(x), b = norm(name); return !!b && (a === b || a.startsWith(b + ' › ')); });
const matches = (r: any, g: CatGroup, name: string) => ([] as string[]).concat(g.field).some((f) => inCat(r?.[f], name));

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
/** 🧩 a business area: work tasks, habits, schedule activities, time tracked, goals and ideas. */
export const workAreaGroups = (): CatGroup[] => ['todo', 'hab', 'sch', 'schi', 'tt', 'goal', 'idea'].map((k) => ({ k, label: LABEL[k], field: 'wcat', defaults: k === 'goal' || k === 'idea' ? { area: 'Work' } : { cat: 'Work' } }));
/** 🛍️ a product category: budget items and expenses. */
export const productGroups = (): CatGroup[] => [{ k: 'bud', label: LABEL.bud, field: 'pcatg' }, { k: 'exp', label: LABEL.exp, field: 'pcatg' }, { k: 'ven', label: LABEL.ven, field: 'pcatg' }];
/** 🏷️ a finance category (personal or business): expenses, budget items and vendors. */
export const financeGroups = (): CatGroup[] => [{ k: 'exp', label: LABEL.exp, field: 'cat' }, { k: 'bud', label: LABEL.bud, field: ['cat', 'catWork'] }, { k: 'ven', label: LABEL.ven, field: 'vcat' }];

export function CategoryPage({ cat, kind, groups, onBack }: { cat: any; kind: string; groups: CatGroup[]; onBack: () => void }) {
  const { list } = useStore();
  const name = String(cat?.name || '');
  const filled = groups.map((g) => ({ g, n: list(g.k).filter((r: any) => matches(r, g, name)).length }));
  const shown = filled.filter((x) => x.n);
  return (
    <div className="catpage">
      <div className="catpage-h">
        <button type="button" className="fclear" onClick={onBack}>← Back</button>
        <h2>{cat?.icon ? cat.icon + ' ' : ''}{name}</h2>
        <span className="mu">{kind}</span>
      </div>
      {shown.length ? <Stats>{shown.map(({ g, n }) => <Stat key={g.k} l={g.label} v={String(n)} />)}</Stats> : <p className="mu">Nothing is filed under {name} yet.</p>}
      {shown.map(({ g, n }) => {
        const first = ([] as string[]).concat(g.field)[0];
        return (
          <section key={g.k} className="catpage-sec">
            <h3>{g.label} <span className="mu">({n})</span></h3>
            {/* the usual list, just this category's; one added here starts in it */}
            <Crud k={g.k} filter={(r: any) => matches(r, g, name)} editable defaults={{ ...g.defaults, [first]: name }} empty={`Nothing in ${name}.`} />
          </section>
        );
      })}
    </div>
  );
}

/** ↗ Open, beside a category's ✏️ and ✕. */
export const openBtn = (open: (c: any) => void) => (c: any) => <button type="button" className="x" title="Open its page: everything filed under it" aria-label={`Open ${c.name}`} onClick={() => open(c)}>↗</button>;
export { PRODCAT_KEY };
