import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// a signed-in store with one row in every list, so each list really draws (in the table too)
const rows = (k: string) => [{ id: 1, name: 'Row', title: 'Row', text: 'Row', site: 'Row', bank: 'Row', share: 'Personal', plat: [], tags: [], created: '2026-10-30T00:00:00.000Z', date: '2026-10-30', k }];
const store: any = { S: { prof: {}, me: {} }, list: rows, add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off', loginPhone: '', saveError: '' };
vi.mock('@/lib/store', async (orig) => ({ ...(await orig<any>()), useStore: () => store }));

describe('every list draws', () => {
  it('without crashing, in the default view and the table', async () => {
    const { C } = await import('@/lib/config');
    const { Crud } = await import('@/components/Crud');
    for (const k of Object.keys(C)) {
      const html = renderToString(h(Crud as any, { k, empty: 'none', editable: true, tableOrder: ['name', '*'], photoInTitle: true, editInName: true, freeze: true }));
      expect(typeof html, k).toBe('string');
    }
  });
  it('the Areas page and Settings draw, with Business areas in the right place', async () => {
    const { LifeAreas } = await import('@/components/pages/lists');
    const { Settings } = await import('@/components/pages/settings');
    expect(renderToString(h(LifeAreas))).toContain('Personal');
    const html = renderToString(h(Settings));
    expect(html).not.toContain('Work categories');
  });
});
describe('budget questions', () => {
  it('ask the base and purchase unit, except for a service', async () => {
    const { C } = await import('@/lib/config');
    const { fieldApplies } = await import('@/components/Crud');
    const { unitText } = await import('@/components/pages/finance');
    expect(unitText(1000, 'g')).toBe('1000 g');
    expect(unitText('', 'kg')).toBe('kg');
    for (const n of ['baseUnit', 'baseQty', 'buyUnit', 'buyQty']) {
      const f: any = C.bud.f.find((x: any) => x.n === n);
      expect(f.t).toBe(n.endsWith('Qty') ? 'number' : 'combo');
      expect(fieldApplies(f, { kind: 'Goods' })).toBe(true);
      expect(fieldApplies(f, { kind: 'Service' })).toBe(false);
    }
  });
});
describe('a contact in the budget', () => {
  const ramesh = { id: 7, name: 'Ramesh', side: 'Professional', biz: ['b1', 'wk:3'], inBud: true, budCost: 20000, budRec: 'Monthly' };
  it('makes a work salary item for their business', async () => {
    const { budgetFromContact } = await import('@/components/pages/people');
    const b = budgetFromContact(ramesh, 1, [{ name: 'Rent' }, { name: 'Salaries & wages' }]);
    expect(b).toMatchObject({ name: 'Ramesh', share: 'Work', biz: ['b1'], rec: 'Monthly', ideal: 20000, lim: 20000, cat: 'Salaries & wages', conId: 7, ctype: 'Fixed cost' });
  });
  it('picks up an item already entered under their name, not a personal one', async () => {
    const { findPayBudget } = await import('@/components/pages/people');
    expect(findPayBudget([{ id: 1, name: ' ramesh ', share: 'Work' }], ramesh)?.id).toBe(1);
    expect(findPayBudget([{ id: 1, name: 'Ramesh', share: 'Personal' }], ramesh)).toBeUndefined();
    expect(findPayBudget([{ id: 1, name: 'Ramesh', share: 'Work', conId: 3 }], ramesh)).toBeUndefined();
  });
});
describe('meal planner', () => {
  it('draws the week by meal, with what is saved', async () => {
    const { MealPlanner } = await import('@/components/pages/health');
    const before = store.S;
    store.S = { ...before, mealPlan: { Mon: { lunch: 'Dal rice' } } };
    const html = renderToString(h(MealPlanner));
    store.S = before;
    for (const x of ['Early morning', 'Pre-workout meal', 'Breakfast', 'Lunch', 'Afternoon ~ Evening mid', 'Dinner', 'Night', 'Mon', 'Sun', 'Dal rice']) expect(html).toContain(x);
  });
});
describe('a sub-item photo', () => {
  it('can come from a link', async () => {
    const { checkPhotoLink } = await import('@/components/Crud');
    expect(checkPhotoLink(' https://x.com/a.jpg ', 'i')).toEqual({ id: 'i', name: 'a.jpg', type: 'link', url: 'https://x.com/a.jpg' });
    expect(checkPhotoLink('not a link')).toBeNull();
  });
});
describe('food logger', () => {
  it('does not require calories, but still asks them up front', async () => {
    const { ASK_FIRST, C } = await import('@/lib/config');
    expect(C.meal.f.find((x: any) => x.n === 'cal')?.opt).toBe(true);
    expect(ASK_FIRST.meal).toContain('cal');
  });
});
describe('meal plan on the calendar', () => {
  it('shows each date its weekday\'s meals, in order, from today on', async () => {
    const { mealsOn } = await import('@/lib/meals');
    const plan = { Mon: { dinner: 'Roti', breakfast: 'Poha', lunch: '' } };
    // 2 Nov 2026 is a Monday
    expect(mealsOn('2026-11-02', plan, '2026-10-31')).toEqual([{ slot: 'Breakfast', food: 'Poha' }, { slot: 'Dinner', food: 'Roti' }]);
    expect(mealsOn('2026-11-03', plan, '2026-10-31')).toEqual([]);
    expect(mealsOn('2026-10-26', plan, '2026-10-31')).toEqual([]);
    expect(mealsOn('2026-11-02', undefined, '2026-10-31')).toEqual([]);
  });
});
describe('journal', () => {
  it('shows what was eaten on that date, in meal order', async () => {
    const { WhatIAte } = await import('@/components/pages/planner');
    const before = store.list;
    store.list = (k: string) => (k === 'meal' ? [{ id: 2, date: '2026-01-05', meal: 'Dinner', food: 'Roti', cal: 300 }, { id: 1, date: '2026-01-05', meal: 'Breakfast', food: 'Poha' }, { id: 3, date: '2026-01-06', meal: 'Lunch', food: 'Rice' }] : before(k));
    const html = renderToString(h(WhatIAte, { date: '2026-01-05' }));
    const none = renderToString(h(WhatIAte, { date: '2026-01-07' }));
    // what's only planned never shows here, even on the same weekday
    const S = store.S;
    store.S = { ...S, mealPlan: { Mon: { lunch: 'Planned dal' } } };
    expect(renderToString(h(WhatIAte, { date: '2026-01-05' }))).not.toContain('Planned dal');
    store.S = S;
    store.list = before;
    expect(html).toContain('what I ate today?');
    expect(html.indexOf('Poha')).toBeLessThan(html.indexOf('Roti'));
    expect(html).not.toContain('Rice');
    expect(none).toBe('');
  });
  it('shows today’s Meal planner meals, each with what was logged for it in brackets', async () => {
    const { WhatIAte } = await import('@/components/pages/planner');
    const { today, DAYS } = await import('@/lib/util');
    const t = today(), day = DAYS[(new Date(t + 'T12:00').getDay() + 6) % 7];
    const before = store.list, S = store.S;
    store.list = (k: string) => (k === 'meal' ? [{ id: 1, date: t, meal: 'Breakfast', food: 'Poha', cal: 250 }, { id: 2, date: t, meal: 'Night', food: 'Milk' }] : before(k));
    store.S = { ...S, mealPlan: { [day]: { breakfast: 'Oats', lunch: 'Dal rice' } } };
    const html = renderToString(h(WhatIAte, { date: t })).replace(/<!-- -->/g, '');
    store.S = S; store.list = before;
    expect(html).toContain('What to eat today &amp; what I ate today?');
    expect(html).toMatch(/<b>Breakfast<\/b> Oats <span[^>]*>\(🍽️ ate: Poha<span class="mu"> · 250 kcal<\/span>\)/);
    expect(html).toMatch(/<b>Lunch<\/b> Dal rice <span class="mu">\(not logged yet\)/);
    expect(html).toMatch(/<b>Night<\/b> <span class="mu">nothing planned<\/span> <span[^>]*>\(🍽️ ate: Milk\)/);
    expect(html.indexOf('Breakfast')).toBeLessThan(html.indexOf('Lunch'));
    expect(html.indexOf('Lunch')).toBeLessThan(html.indexOf('Night'));
  });
});
describe('direct or indirect cost', () => {
  it('is only asked for a business', async () => {
    const { C } = await import('@/lib/config');
    const { fieldApplies } = await import('@/components/Crud');
    const f: any = C.bud.f.find((x: any) => x.n === 'cdir');
    expect(fieldApplies(f, { share: 'Personal' })).toBe(false);
    expect(fieldApplies(f, {})).toBe(false);
    expect(fieldApplies(f, { share: 'Work' })).toBe(true);
    expect(fieldApplies(f, { share: 'Both' })).toBe(true);
  });
});
describe('words', () => {
  it('ask the life area up front', async () => {
    const { ASK_FIRST, C } = await import('@/lib/config');
    expect(C.word.f.find((x: any) => x.n === 'area')?.l).toBe('Life area');
    expect(ASK_FIRST.word).toContain('area');
  });
});
describe('schedule sub-activities', () => {
  it('reset by unticking, keeping everything else', async () => {
    const { untick } = await import('@/components/Crud');
    expect(untick([{ t: 'A', d: true, m: 5 }, { t: 'B', s: 1, d: true }, { t: 'C' }])).toEqual([{ t: 'A', m: 5 }, { t: 'B', s: 1 }, { t: 'C' }]);
  });
  it('offer Reset only when something is ticked', async () => {
    const { ChecklistView } = await import('@/components/Crud');
    const draw = (v: any) => renderToString(h(ChecklistView, { v, reset: true, onSet() {} }));
    expect(draw([{ t: 'A', d: true }])).toContain('Reset');
    expect(draw([{ t: 'A' }])).not.toContain('Reset');
  });
});
describe('a word', () => {
  it('uses its text as the cover with no photo, and cannot be added twice', async () => {
    const { C } = await import('@/lib/config');
    expect((C.word.f.find((x: any) => x.n === 'photo') as any).coverText).toBe(true);
    expect(C.word.unique).toBe('word');
  });
});
describe('formatting buttons', () => {
  it('all carry a tooltip', async () => {
    const { readFileSync } = await import('node:fs');
    for (const p of ['notes', 'lists', 'planner']) {
      const src = readFileSync(`components/pages/${p}.tsx`, 'utf8');
      expect(src).toContain('className="tbb" data-tip=');
      expect(src).not.toMatch(/className="tbb" (?!data-tip)/);
    }
    expect(readFileSync('app/material.css', 'utf8')).toContain('content:attr(data-tip)');
  });
});
describe('goals', () => {
  it('are one list, asking its type, nothing kept back for one kind', async () => {
    const { C, NAV } = await import('@/lib/config');
    expect(C.goal.f.some((x: any) => x.n === 'kind')).toBe(true);
    expect(C.goal.f.filter((x: any) => x.showWhen).map((x: any) => x.n)).toEqual(['biz', 'wcat']);
    const by = (n: string): any => C.goal.f.find((x: any) => x.n === n);
    expect(by('measure')).toMatchObject({ hide: true, noShow: true }); // 📏 Done when… is no longer asked
    expect(by('why').opt).toBeFalsy(); expect(by('deleg')).toMatchObject({ l: 'Delegate to', ref: 'con' });
    expect(by('prog')).toBeUndefined();
    expect(by('status').o).toEqual(['Not started', 'In progress', 'On hold', 'Completed']);
    expect(by('biz').many).toBe(true);
    expect(by('share').o).toEqual(['Personal', 'Work', 'Both']);
    // 🗂️ All first, then the jobs
    expect(by('biz').refExtra((k: string) => (k === 'wk' ? [{ id: 3, company: 'Acme' }] : [])).map((x: any) => x[0])).toEqual(['*', 'wk:3']);
    const { rowScope } = await import('@/lib/config');
    expect(rowScope(C.goal, { biz: ['wk:3'] })).toBe('work');
    expect(rowScope(C.goal, {})).toBe('life');
    expect((C.goal.f.find((x: any) => x.n === 'horizon') as any).o.slice(0, 6)).toEqual(['1 hour', '1 day', '1 week', '1 month', '1 quarter', '1 year']);
    expect(NAV.find((n) => n.k === 'goals')?.t).toBe('Vision and Goals');
    const { Goals } = await import('@/components/pages/goals');
    const html = renderToString(h(Goals));
    expect(html).not.toContain('Projects (');
  });
});
describe('the goals table', () => {
  it('lists its columns in the chosen order, then the dates', async () => {
    const { Goals } = await import('@/components/pages/goals');
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/pages/goals.tsx', 'utf8')).toContain("tableOrder={['title', 'why', 'status', 'area', 'wcat', 'steps', 'horizon', 'start', 'by']}");
    expect(typeof Goals).toBe('function');
  });
});
describe('goals order', () => {
  it('can be dragged', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/pages/goals.tsx', 'utf8')).toMatch(/k="goal"[\s\S]{0,200}reorderable/);
  });
});
describe('a schedule line', () => {
  it('says what the activity is done using, in both schedules', async () => {
    const { C } = await import('@/lib/config');
    const { SchLine } = await import('@/components/pages/planner');
    for (const k of ['sch', 'schi']) expect(C[k].f.find((f: any) => f.n === 'uses')?.t).toBe('links');
    const before = store.list;
    store.list = (k: string) => (k === 'sw' ? [{ id: 5, name: 'Notion' }] : k === 'bud' ? [{ id: 6, name: 'Pen' }] : []);
    const html = renderToString(h(SchLine, { r: { id: 1, title: 'Journaling', from: '04:30', to: '05:00', uses: ['sw:5', 'bud:6'] } }));
    const none = renderToString(h(SchLine, { r: { id: 1, title: 'Journaling' } }));
    for (const why of ['clear my head', 'To clear my head']) expect(renderToString(h(SchLine, { r: { id: 1, title: 'Journaling', why } })).replace(/<!-- -->/g, '')).toContain(' to <b>clear my head</b>');
    expect(C.schi.f.find((f: any) => f.n === 'why')?.opt).toBe(true);
    store.list = before;
    expect(html.replace(/<!-- -->/g, '')).toContain('using <b>Notion, Pen</b>');
    expect(none).not.toContain('using');
  });
});
describe('typing @', () => {
  it('stamps the time in word details, and opens the link menu (dated comment first) in the journal', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/pages/lists.tsx', 'utf8')).toContain('stampOnAt(e, ed.current)');
    expect(readFileSync('components/pages/planner.tsx', 'utf8')).toContain('mentionKey(e);');
    const { stampOnAt } = await import('@/components/pages/planner');
    let stopped = false;
    stampOnAt({ key: 'a', ctrlKey: false, metaKey: false, preventDefault() { stopped = true; } }, {} as any);
    expect(stopped).toBe(false);
  });
});
describe('adding music', () => {
  it('asks the link first, and the rest can wait', async () => {
    const { ASK_FIRST, C } = await import('@/lib/config');
    const by = (n: string): any => C.mus.f.find((x: any) => x.n === n);
    expect(by('url').askFirst).toBe(true);
    expect(ASK_FIRST.mus).toEqual(['url']);
    for (const f of C.mus.f as any[]) if (f.n !== 'notes') expect(f.opt, f.n).toBe(true);
  });
});
describe('sub-item minutes', () => {
  it('can be fractions', async () => {
    const { fmtMinsShort } = await import('@/components/Crud');
    expect(fmtMinsShort(0.5)).toBe('0.5m');
    expect(fmtMinsShort(90)).toBe('1h 30m');
  });
});
describe('a budget name', () => {
  it('shows material, colour and purchase unit in brackets', async () => {
    const { lookOf } = await import('@/components/pages/finance');
    expect(lookOf({ material: 'Steel', buyQty: 1, buyUnit: 'kg' })).toBe(' (Steel) (1 kg)');
    expect(lookOf({ buyUnit: 'box' })).toBe(' (box)');
    expect(lookOf({ buyQty: 5 })).toBe('');
    expect(lookOf({ share: 'Both', buyQty: 1, buyQtyWork: 5, buyUnit: 'kg' })).toBe(' (👤 1 kg · 💼 5 kg)');
    expect(lookOf({ share: 'Both', buyQty: 1, buyQtyWork: 1, buyUnit: 'kg' })).toBe(' (1 kg)');
    expect(lookOf({ share: 'Work', buyQty: 1, buyQtyWork: 5, buyUnit: 'kg' })).toBe(' (1 kg)');
  });
});
describe('songs in no playlist', () => {
  it('are told apart', async () => {
    const { notInPlaylist } = await import('@/components/pages/lists');
    expect([{}, { pls: [] }, { pls: [''] }].every(notInPlaylist)).toBe(true);
    expect(notInPlaylist({ pls: ['Gym'] })).toBe(false);
  });
});
describe('adding a budget', () => {
  it('asks its photo and place up front, and links the place', async () => {
    const { ASK_FIRST, C } = await import('@/lib/config');
    expect(ASK_FIRST.bud).toEqual(expect.arrayContaining(['photo', 'plc']));
    expect(C.bud.f.find((x: any) => x.n === 'plc')).toMatchObject({ ref: 'plc', l: 'Related to place' });
  });
});
describe('expense form', () => {
  it('starts time on Not sure, and offers vendors first in To', async () => {
    const { C } = await import('@/lib/config');
    const by = (n: string): any => C.exp.f.find((x: any) => x.n === n);
    expect(by('time').unsureFirst).toBe(true);
    expect(by('merch').from[0][0]).toBe('ven');
    expect(by('merch').from.map((x: any) => x[0])).toEqual(expect.arrayContaining(['biz', 'wk', 'con']));
    expect(by('notes')).toMatchObject({ l: 'Notes / description', opt: true });
    // Qty × Amount per qty works out the total (brought back on 2026-11-04)
    expect(by('unit')).toMatchObject({ l: 'Amount per qty', opt: true });
    expect(by('amt').mul).toEqual(['qty', 'unit']);
  });
});
describe('expense sub-category analytics', () => {
  it('resolves plain and older separator-based sub-category values', async () => {
    const { expenseCatValue, seedFinCats } = await import('@/lib/categories');
    const cats = seedFinCats().map((c: any) => c.name === 'Diet' ? { ...c, subs: [...c.subs, 'Vegetables'] } : c);
    expect(expenseCatValue(cats, 'Vegetables')).toBe('Diet › Vegetables');
    expect(expenseCatValue(cats, 'Diet > Vegetables')).toBe('Diet › Vegetables');
  });
  describe('budget Hindi name', () => {
    it('stores a hidden Hindi field for automatic translations', async () => {
      const { C } = await import('@/lib/config');
      const hi = C.bud.f.find((f: any) => f.n === 'hi');
      expect(hi).toMatchObject({ hide: true, noCol: true, noShow: true });
    });
  });
});
describe('Finance Overview periods', () => {
  it('offers the six views', async () => {
    const { FinOverview } = await import('@/components/pages/finance');
    const html = renderToString(h(FinOverview));
    for (const x of ['Today', 'Yesterday', 'This week', 'This month', 'This year', 'Last month']) expect(html).toContain(x);
    expect(html).toContain('Money In (this month)');
    expect(html).toContain('Earnings (this month)');
    expect(html).not.toContain('Income (this month)');
  });
});
describe('Finance Overview', () => {
  it('has no savings rate', async () => {
    const { FinOverview } = await import('@/components/pages/finance');
    expect(renderToString(h(FinOverview))).not.toContain('Savings rate');
  });
});
describe('money forms', () => {
  it('money in asks the bank account, unless it is cash; expenses offer Yesterday', async () => {
    const { C } = await import('@/lib/config');
    const { fieldApplies } = await import('@/components/Crud');
    const bank: any = C.inc.f.find((x: any) => x.n === 'bank');
    expect(bank.ref).toBe('bank');
    expect(fieldApplies(bank, { pay: 'UPI' })).toBe(true);
    expect(fieldApplies(bank, { pay: 'Cash' })).toBe(false);
    expect((C.exp.f.find((x: any) => x.n === 'date') as any).yesterday).toBe(true);
    const { daysAgo } = await import('@/lib/util');
    expect(daysAgo(1, new Date(2026, 0, 1, 12))).toBe('2025-12-31');
  });
});
describe('money in contacts', () => {
  it('allows creating a contact from the Received from dropdown', async () => {
    const { C } = await import('@/lib/config');
    const receivedFrom = C.inc.f.find((f: any) => f.n === 'con');
    expect(receivedFrom).toMatchObject({ ref: 'con', addNew: 'contact' });
  });
  it('allows notes or a description', async () => {
    const { C } = await import('@/lib/config');
    expect(C.inc.f.find((f: any) => f.n === 'notes')).toMatchObject({
      l: 'Notes / description',
      opt: true,
    });
  });
});
describe('journal money', () => {
  it('shows every line for today, and nothing for a day without money', async () => {
    const { DayMoney } = await import('@/components/pages/planner');
    const { today } = await import('@/lib/util');
    const before = store.list;
    store.list = () => [];
    const html = renderToString(h(DayMoney, { date: today() }));
    const empty = renderToString(h(DayMoney, { date: '2020-01-01' }));
    store.list = before;
    for (const x of ['Money in', 'Earning', 'Got', 'Debt taken', 'Money out', 'Spent', 'Needs', 'Wants', 'Donated', 'Debt cleared', 'Debt gave', 'Invested', 'Total bank balance', 'Total debt']) expect(html).toContain(x);
    expect(empty).toBe('');
  });
  it('lists each bank account’s balance under today’s total, largest first', async () => {
    const { DayMoney } = await import('@/components/pages/planner');
    const { today } = await import('@/lib/util');
    const before = store.list;
    store.list = (k: string) => (k === 'bank' ? [{ id: 1, bank: 'SBI', bal: 500 }, { id: 2, bank: 'HDFC Bank', atype: 'Savings', bal: 9000 }, { id: 3, bank: 'Old', bal: 1, arch: true }] : []);
    const html = renderToString(h(DayMoney, { date: today() }));
    store.list = before;
    expect(html.indexOf('HDFC Bank · Savings')).toBeGreaterThan(html.indexOf('Total bank balance'));
    expect(html.indexOf('SBI')).toBeGreaterThan(html.indexOf('HDFC Bank'));
    expect(html.indexOf('Total debt')).toBeGreaterThan(html.indexOf('SBI'));
    expect(html).not.toContain('Old');
  });
});
describe('a checklist item', () => {
  it('can run over several lines', async () => {
    const { ChecklistView, checkItems } = await import('@/components/Crud');
    expect(checkItems([{ t: 'one\ntwo' }])[0].t).toBe('one\ntwo');
    expect(renderToString(h(ChecklistView, { v: [{ t: 'one\ntwo' }] }))).toContain('one\ntwo');
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/Crud.tsx', 'utf8')).toContain("e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); insert");
  });
});
describe('a question with show and hide rules', () => {
  it('needs both to agree', async () => {
    const { C } = await import('@/lib/config');
    const { isHiddenBy } = await import('@/components/Crud');
    const f: any = C.bud.f.find((x: any) => x.n === 'buyQtyWork');
    const form = (a: Record<string, string>) => ([dep, vals]: [string, string[]]) => vals.includes(a[dep] ?? '');
    expect(isHiddenBy(f, form({ share: 'Both', kind: 'Goods' }))).toBe(false);
    expect(isHiddenBy(f, form({ share: 'Personal', kind: 'Goods' }))).toBe(true);
    expect(isHiddenBy(f, form({ share: 'Both', kind: 'Service' }))).toBe(true);
    expect(isHiddenBy({}, () => true)).toBe(false);
  });
});
describe('the Diet page', () => {
  it('has a Dishes tab, and meals ask the time', async () => {
    const { Diet, MealPlanner } = await import('@/components/pages/health');
    expect(renderToString(h(Diet))).toContain('Dishes');
    expect(renderToString(h(MealPlanner))).toContain('＋ Dish');
    const { ASK_FIRST, C } = await import('@/lib/config');
    expect(ASK_FIRST.meal).toEqual(expect.arrayContaining(['food', 'photo']));
    expect(ASK_FIRST.dish).toEqual(expect.arrayContaining(['photo', 'cuisine', 'mtype', 'dkind', 'ingr', 'cal', 'pro', 'carb', 'fat', 'fib', 'season', 'notes']));
    const by = (n: string): any => C.meal.f.find((x: any) => x.n === n);
    expect(by('time').unsure).toBe('Not sure');
    expect([by('food').l, by('food').t, by('meal').l]).toEqual(['Meal or ingredients', 'chips', 'Meal time type']);
    const { MEAL_SLOTS } = await import('@/lib/meals');
    expect(by('meal').o).toEqual(MEAL_SLOTS.map(([, l]) => l));
    expect(by('photo').img).toBe(true);
    expect((C.meal.f.find((x: any) => x.n === 'food') as any).from[0][0]).toBe('dish');
  });
});
describe('Diet type tab', () => {
  it('holds the goals, not Today', async () => {
    const { Diet, DietGoals, splitList } = await import('@/components/pages/health');
    expect(renderToString(h(Diet))).toContain('Diet type');
    expect(renderToString(h(Diet))).not.toContain('Diet goals');
    const form = renderToString(h(DietGoals));
    for (const x of ['Allergic to', 'Foods to avoid', 'Daily calorie goal', 'Edit']) expect(form).toContain(x);
    expect(form).not.toContain('Save');
    expect(splitList(' Peanuts, ,peanuts,Peanuts ,Soy')).toEqual(['Peanuts', 'peanuts', 'Soy']);
  });
});
describe('dish ingredients', () => {
  it('come from food budget items only', async () => {
    const { C } = await import('@/lib/config');
    const f: any = C.dish.f.find((x: any) => x.n === 'ingr');
    expect(f.links[0][0]).toBe('bud');
    expect([{ cat: 'Diet › Grocery' }, { cat: 'Food & Ingredients (COGS)' }].every(f.linkIf)).toBe(true);
    expect([{ cat: 'Rent' }, {}, { cat: 'Diet', arch: true }].some(f.linkIf)).toBe(false);
  });
});
describe('the Physical page', () => {
  it('has the workout plan and logger as tabs of one page', async () => {
    const { NAV } = await import('@/lib/config');
    const { routePath } = await import('@/lib/slug');
    expect(NAV.find((n) => n.k === 'health')?.subs).toHaveLength(1);
    expect(routePath('health', 'x')).toBe('/physical');
    const { Physical } = await import('@/components/pages/health');
    const html = renderToString(h(Physical));
    expect(html).toContain('Workout plan');
    expect(html).toContain('Physical logger');
    expect(html).toContain('💪 Muscles');
    const { Workout } = await import('@/components/pages/health');
    expect(renderToString(h(Workout))).not.toContain('Muscles (');
  });
});
describe('a schedule activity', () => {
  it('is done by its own tick only, apart from its sub-activities', async () => {
    const { schDone } = await import('@/components/pages/planner');
    expect(schDone({ done: true })).toBe(true);
    expect(schDone({})).toBe(false);
    expect(schDone({ sub: [{ t: 'a', d: true }, { t: 'b' }], done: true })).toBe(true);
    expect(schDone({ sub: [{ t: 'a', d: true }] })).toBe(false);
  });
});
describe('dish meal type', () => {
  it('has your labels', async () => {
    const { C, ASK_FIRST } = await import('@/lib/config');
    expect((C.dish.f.find((x: any) => x.n === 'dkind') as any).o).toEqual(['Sabzi', 'Curry', 'Snack', 'Beverage', 'Bread', 'Other', 'Sweet', 'Rice']);
    expect((C.dish.f.find((x: any) => x.n === 'dkind') as any).l).toBe('Dish type');
    expect((C.dish.f.find((x: any) => x.n === 'mealType') as any).o).toEqual(['Breakfast', 'Pre-workout meal', 'Post-workout meal', 'Lunch', 'Dinner', 'Bed diet']);
    expect((C.dish.f.find((x: any) => x.n === 'mtype') as any).o).toEqual(expect.not.arrayContaining(['Breakfast', 'Pre-workout meal', 'Post-workout meal', 'Lunch', 'Dinner']));
    expect(ASK_FIRST.dish).toContain('dkind');
    expect(ASK_FIRST.dish).toContain('mealType');
  });
});
describe('Todo', () => {
  it('has Today beside All, Personal and Work (one row of tabs, like Goals)', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('components/pages/planner.tsx', 'utf8');
    expect(src).toContain("['📅 Today', <TodoTab");
    expect(src).not.toContain('label="📋 Tasks"');
  });
  it('bulk edits only what was picked', async () => {
    const { todoBulkChanges } = await import('@/components/BulkTodo');
    expect(todoBulkChanges({})).toEqual({});
    expect(todoBulkChanges({ plc: '5', important: 'Yes', urgent: 'No' })).toEqual({ plc: '5', important: true, urgent: false });
    expect(todoBulkChanges({ due: '-' })).toEqual({ due: '', dueT: '' });
    expect(todoBulkChanges({ cat: 'Health' })).toEqual({ cat: 'Health', work: '', wcat: '' });
    expect(todoBulkChanges({ cat: 'Work', deleg: 'ven:2' })).toEqual({ cat: 'Work', deleg: 'ven:2' });
  });
});
describe('Goals by tenure', () => {
  it('offers each view', async () => {
    const { Goals } = await import('@/components/pages/goals');
    const html = renderToString(h(Goals));
    for (const x of ['By week', 'By month', 'By quarter', 'By year', 'By 5 years']) expect(html).toContain(x);
  });
});
describe('Grateful view', () => {
  it('lists who you are grateful to, and offers the rest', async () => {
    const { GratefulContacts } = await import('@/components/pages/people');
    const before = store.list;
    store.list = (k: string) => (k === 'con' ? [{ id: 1, name: 'Asha', grateful: 'Her help' }, { id: 2, name: 'Ravi' }, { id: 3, name: 'Old', grateful: 'x', arch: true }] : []);
    const html = renderToString(h(GratefulContacts));
    store.list = before;
    expect(html).toContain('Grateful (1)');
    expect(html).toContain('Her help');
    expect(html).not.toContain('Old');
  });
});
describe('journal quotes', () => {
  it('are told apart by their words alone', async () => {
    const { quoteKey } = await import('@/components/pages/planner');
    expect(quoteKey('“Be  kind.” ~ Someone')).toBe(quoteKey('Be kind.'));
    expect(quoteKey('“ ” ~ ')).toBe('');
  });
});
describe('journal printing', () => {
  it('is offered in every view', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('components/pages/planner.tsx', 'utf8');
    expect(src.match(/printEntry\((r|view)\)/g)).toHaveLength(4);
  });
});
describe('the workout plan', () => {
  it('offers Every day and shows that block', async () => {
    const { C } = await import('@/lib/config');
    expect((C.wp.f.find((x: any) => x.n === 'day') as any).o).toContain('Every day');
    const { Workout } = await import('@/components/pages/health');
    expect(renderToString(h(Workout))).toContain('Warm-up (every day)');
    expect(renderToString(h(Workout))).toContain('General cool-down (every day)');
  });
});
describe('a sub-activity linked to a budget item', () => {
  it('follows its name and photo', async () => {
    const { C } = await import('@/lib/config');
    const { ChecklistView, fromBudget } = await import('@/components/Crud');
    for (const k of ['sch', 'schi']) expect((C[k].f.find((f: any) => f.n === 'sub') as any).budLink).toBe(true);
    const buds = [{ id: 5, name: 'Running shoes', photo: { id: 'p', url: 'https://x/s.jpg' } }];
    expect(fromBudget({ t: 'Shoes', b: '5', d: true }, buds)).toMatchObject({ t: 'Running shoes', d: true, p: buds[0].photo });
    expect(fromBudget({ t: 'Shoes', b: '9' }, buds).t).toBe('Shoes');
    expect(fromBudget({ t: 'Own', p: 1 }, buds)).toEqual({ t: 'Own', p: 1 });
    const before = store.list;
    store.list = (k: string) => (k === 'bud' ? buds : []);
    const html = renderToString(h(ChecklistView, { v: [{ t: 'Shoes', b: '5' }] }));
    store.list = before;
    expect(html).toContain('Running shoes');
  });
});
describe('workout exercises', () => {
  it('have their own tab, and the plan picks from them', async () => {
    const { C } = await import('@/lib/config');
    const { Physical, Workout } = await import('@/components/pages/health');
    // the 5th tab of Physical, after Muscle balance (not inside the Workout plan tab)
    const html = renderToString(h(Physical));
    expect(html.indexOf('Exercises')).toBeGreaterThan(html.indexOf('Muscle balance'));
    expect(renderToString(h(Workout))).not.toContain('Exercises (');
    expect(C.exer.unique).toBe('name');
    expect((C.wp.f.find((x: any) => x.n === 'ex') as any).from[0][0]).toBe('exer');
  });
});
describe('an every-day exercise', () => {
  it('does not need a muscle; any other day does', async () => {
    const { C } = await import('@/lib/config');
    const mus: any = C.wp.f.find((x: any) => x.n === 'mus');
    const fd = (day: string) => { const f = new FormData(); f.set('day', day); return f; };
    expect(mus.opt).toBe(true);
    expect(mus.needWhen(fd('Every day'))).toBe(false);
    expect(mus.needWhen(fd('Mon'))).toBe(true);
  });
});
describe('schedule ticks', () => {
  it('can mark an activity missed', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('components/pages/planner.tsx', 'utf8');
    expect(src).toContain('setMissed: (r: any, missed: boolean)');
    expect(src.match(/doneTick=\{past.doneTick \|\| schTick\}/g)).toHaveLength(1);
    // the ideal list ticks (and marks missed) in its Yesterday and Today tabs
    expect(src).toContain("doneTick={dv.view === 'yesterday' ? past.doneTick : dv.view === 'today' ? schTick : undefined}");
    expect(readFileSync('components/Crud.tsx', 'utf8').match(/<ThreeTick /g)).toHaveLength(2);
  });
});
describe('the wardrobe', () => {
  it('is one 👕 Wear plan with a mode for what you dress for (not a tab each), with Skin and Hair care', async () => {
    const { Clothing, clothCell } = await import('@/components/pages/lists');
    const html = renderToString(h(Clothing));
    expect(html).toContain('👕 Wear'); expect(html).toContain('Skin care'); expect(html).toContain('Hair care');
    // opens on 📅 Today: each kind of wear for today
    for (const x of ['📅 Today', '🎨 Colour plan', 'Casual wear', 'Formal workwear', 'Work wear', 'Workout wear', 'Sleepwear']) expect(html).toContain(x);
    expect(clothCell('', 'Monday:w1')).toBe('Monday:w1');
    expect(clothCell('sleep', 'Monday:w1')).toBe('sleep/Monday:w1');
  });
});
describe('browser extensions', () => {
  it('are a type of their own that also counts as web', async () => {
    const { PLATS, C } = await import('@/lib/config');
    const { onPlatform } = await import('@/components/pages/lists');
    expect(PLATS).toContain('Browser extension');
    const ext = { plat: ['Browser extension'] };
    expect(onPlatform(ext, 'Browser extension') && onPlatform(ext, 'Web application')).toBe(true);
    expect(onPlatform(ext, 'Mobile application')).toBe(false);
    expect(onPlatform({ plat: ['Web application'] }, 'Browser extension')).toBe(false);
    const pcat: any = C.pw.f.find((x: any) => x.n === 'pcat');
    expect(pcat.opts((k: string) => (k === 'pcat' ? [{ name: 'Health' }] : []))).toContain('Health');
  });
});
describe('login emails', () => {
  it('can be copied', async () => {
    const { C } = await import('@/lib/config');
    expect((C.pw.f.find((x: any) => x.n === 'email') as any).copy).toBe(true);
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/pages/lists.tsx', 'utf8')).toContain('<CopyBtn text={p.email}');
  });
});
describe('long lists', () => {
  it('flatten for searching, naming sub-categories with their main one', async () => {
    const { flatOptions } = await import('@/components/Crud');
    expect(flatOptions(['A', { g: 'Diet', self: true, o: ['Grocery'] }, { g: 'Rent', o: ['Office'] }]).map((x) => x.v)).toEqual(['A', 'Diet', 'Diet › Grocery', 'Rent › Office']);
  });
  it('get a search box in forms; interest on a debt is optional', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/Crud.tsx', 'utf8')).toContain('refOpts(f, list).length > LONG_LIST');
    const { C } = await import('@/lib/config');
    expect((C.debt.f.find((x: any) => x.n === 'rate') as any).opt).toBe(true);
  });
});
describe('debt forms', () => {
  it('ask the amount, not the balance, and only offer debts of the right direction', async () => {
    const { C } = await import('@/lib/config');
    const by = (k: string, n: string): any => C[k].f.find((x: any) => x.n === n);
    expect(by('debt', 'orig').m).toBe(true);
    expect(by('debt', 'bal').derive({ bal: 5 })).toBe(5);
    expect(by('exp', 'debt').linkIf({ direction: 'Lent' })).toBe(false);
    expect(by('exp', 'debt').linkIf({ direction: 'Owed' })).toBe(true);
    expect(by('inc', 'repay').linkIf({ direction: 'Lent' })).toBe(true);
  });
});
describe('filters', () => {
  it('can be is or is not', async () => {
    const { passesPick } = await import('@/components/Crud');
    expect(passesPick(['Food', 'Food › Dairy'], 'Food', false)).toBe(true);
    expect(passesPick(['Rent'], 'Food', false)).toBe(false);
    expect(passesPick(['Food', 'Food › Dairy'], 'Food', true)).toBe(false);
    expect(passesPick(['Rent'], 'Food', true)).toBe(true);
    expect(passesPick(['Both'], 'Food', false, 'Both')).toBe(true);
  });
  it('search, dates and open / done can be turned around too', async () => {
    const { applyFilters } = await import('@/components/Crud');
    const fields: any[] = [{ n: 'name', l: 'Name' }, { n: 'date', l: 'Date', t: 'date' }];
    const rows = [{ id: 1, name: 'Apple', date: '2026-01-05', done: true }, { id: 2, name: 'Pear', date: '2026-03-05' }];
    const ids = (flt: any, done = false) => applyFilters(fields, rows, flt, () => [], done).map((r: any) => r.id);
    expect(ids({ __q: 'app' })).toEqual([1]);
    expect(ids({ __q: 'app', __not___q: '1' })).toEqual([2]);
    expect(ids({ __to: '2026-02-01' })).toEqual([1]);
    expect(ids({ __to: '2026-02-01', __not___date: '1' })).toEqual([2]);
    expect(ids({ __done: 'done' }, true)).toEqual([1]);
    expect(ids({ __done: 'done', __not___done: '1' }, true)).toEqual([2]);
    expect(ids({ __not___q: '1', __not___date: '1', __not___done: '1' }, true)).toEqual([1, 2]);
  });
});
describe('Finance Overview', () => {
  it('draws', async () => {
    const { FinOverview } = await import('@/components/pages/finance');
    expect(renderToString(h(FinOverview))).toContain('Net worth');
  });
});
describe('Quick capture', () => {
  it('draws', async () => {
    const { QuickCapture } = await import('@/components/QuickCapture');
    expect(renderToString(h(QuickCapture, { go() {} }))).toContain('Quick capture');
  });
});
describe('new screens', () => {
  it('Overview with today’s schedule beside today’s goals, tasks and Buy ASAP, and Software with its filters, draw', async () => {
    const { Home } = await import('@/components/pages/home');
    const html = renderToString(h(Home));
    expect(html).toContain('Today’s schedule');
    expect(html).toContain('📅 TODAY');
    expect(html).toContain('⚡ Buy ASAP');
    expect(html).not.toContain('Needs you today');
    expect(html).not.toContain('Weekly review');
    expect(html).not.toContain('Relationships');
    expect(html).toContain('Habit tracker');
    expect(html).toContain('Today’s workout plan');
    const { Software } = await import('@/components/pages/lists');
    const sw = renderToString(h(Software));
    expect(sw).toContain('Mobile');
    expect(sw).toContain('Local');
  });
  it('questions asked first are real fields, and search finds vendors and documents', async () => {
    const { ASK_FIRST, C } = await import('@/lib/config');
    for (const [k, names] of Object.entries(ASK_FIRST)) for (const n of names) expect(C[k].f.some((f) => f.n === n), `${k}.${n}`).toBe(true);
    const { searchData } = await import('@/lib/search');
    const list = (k: string): any[] => (k === 'ven' ? [{ id: 1, name: 'Airtel' }] : k === 'adh' ? [{ id: 2, no: '123412341234' }] : []);
    expect(searchData(list, ['airtel'])[0].k).toBe('ven');
    expect(searchData(list, ['aadhaar'])[0].k).toBe('adh');
    expect(searchData(list, ['1234'])).toEqual([]);
  });
});
describe('Finance categories', () => {
  it('has a Business tab beside Personal, with the list gone from Settings', async () => {
    const { Categories } = await import('@/components/pages/finance');
    const html = renderToString(h(Categories));
    expect(html).toContain('Personal');
    expect(html).toContain('Business');
    const { Settings } = await import('@/components/pages/settings');
    expect(renderToString(h(Settings))).not.toContain('No business categories');
  });
});
describe('Finance categories, indented', () => {
  it('works out sub-category changes, refusing blanks and duplicates', async () => {
    const { nextSubs } = await import('@/components/pages/finance');
    expect(nextSubs(['Milk'], null, ' Eggs ')).toEqual(['Milk', 'Eggs']);
    expect(nextSubs(['Milk', 'Eggs'], 'Milk', 'Dairy')).toEqual(['Dairy', 'Eggs']);
    expect(nextSubs(['Milk', 'Eggs'], 'Milk', null)).toEqual(['Eggs']);
    expect(nextSubs(['Milk'], null, '  ')).toBeNull();
    expect(nextSubs(['Milk', 'Eggs'], null, 'milk')).toBeNull();
    expect(nextSubs(['Milk', 'Eggs'], 'Milk', 'eggs')).toBeNull();
    expect(nextSubs(['Milk'], 'Milk', 'MILK')).toEqual(['MILK']);
  });
  it('draws sub-categories under their category', async () => {
    const { Categories } = await import('@/components/pages/finance');
    const list = store.list;
    store.list = (k: string) => (k === 'fcat' ? [{ id: 1, name: 'Diet', subs: ['Grocery'] }] : list(k));
    const html = renderToString(h(Categories));
    store.list = list;
    expect(html).toContain('ct-sub');
    // it opens indented, and Table, Gallery and List are there too
    for (const v of ['Table', 'Gallery', 'List', 'Indented']) expect(html).toContain(v);
    expect(html).toContain('Grocery');
  });
});
describe('a list shown only its own way', () => {
  it('ignores the view saved in this browser', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('components/Crud.tsx', 'utf8');
    expect(src).toContain("const view = onlyOwn >= 0 ? ownKey(onlyOwn) : savedView;");
  });
});
describe('a budget\'s category from its name', () => {
  const data: Record<string, any[]> = {
    fcat: [{ name: 'Transportation', subs: ['Fuel'] }, { name: 'Bills', subs: ['Phone recharge'] }, { name: 'Diet', subs: [] }],
    bcat: [{ name: 'Logistics', subs: ['Repair'] }],
    bud: [{ name: 'Gym', cat: 'Health › Gym' }, { name: 'Gym', cat: 'Work gym', share: 'Work' }],
    exp: [{ desc: 'Chai', cat: 'Diet', date: '2026-10-01' }, { desc: 'Tyres', cat: 'Logistics › Repair', share: 'Work', date: '2026-10-01' }],
  };
  const list = (k: string) => data[k] || [];
  it('finds it from past rows, category names and common words', async () => {
    const { guessBudgetCat } = await import('@/components/pages/finance');
    expect(guessBudgetCat(list, 'gym')).toBe('Health › Gym');
    expect(guessBudgetCat(list, 'Chai')).toBe('Diet');
    expect(guessBudgetCat(list, 'Phone recharge')).toBe('Bills › Phone recharge');
    expect(guessBudgetCat(list, 'Petrol')).toBe('Transportation › Fuel');
    expect(guessBudgetCat(list, 'zzz')).toBe('');
  });
  it('keeps personal and work apart', async () => {
    const { guessBudgetCat } = await import('@/components/pages/finance');
    expect(guessBudgetCat(list, 'gym', 'Work')).toBe('Work gym');
    expect(guessBudgetCat(list, 'Tyres', 'Work')).toBe('Logistics › Repair');
    expect(guessBudgetCat(list, 'Tyres', 'Personal')).toBe('');
  });
});
describe('names with material and colour', () => {
  it('follow the name, skipping what is not set', async () => {
    const { lookOf } = await import('@/components/pages/finance');
    expect(lookOf({ material: 'Steel', color: 'Black' })).toBe(' (Steel) (Black)');
    expect(lookOf({ material: ['Steel', 'Wood'], color: ['Black', 'White'] })).toBe(' (Steel, Wood) (Black, White)');
    expect(lookOf({ color: 'Black' })).toBe(' (Black)');
    expect(lookOf({})).toBe('');
    expect(lookOf(undefined)).toBe('');
  });
  it('sit on the name column in the table, not the first column', async () => {
    const { Crud } = await import('@/components/Crud');
    const { C } = await import('@/lib/config');
    expect(C.exp.f[0].n).toBe('share');
    const list = store.list;
    store.list = (k: string) => (k === 'exp' ? [{ id: 1, desc: 'Lunch', share: 'Personal', date: '2026-10-30', amt: 5 }] : list(k));
    const html = renderToString(h(Crud as any, { k: 'exp', empty: '', titleSuffix: () => ' (Steel)' }));
    store.list = list;
    expect(html).toContain('Lunch');
  });
});
describe('budget: archive and quantity on each side', () => {
  it('a Both item totals both quantities; others are left alone', async () => {
    const { bothLim } = await import('@/components/pages/finance');
    expect(bothLim({ share: 'Both', qty: '2', qtyWork: '3', ideal: 100 })).toBe(500);
    expect(bothLim({ share: 'Both', qty: '2', qtyWork: '3', ideal: 100, cur: 50 })).toBe(250);
    expect(bothLim({ share: 'Both', qty: '2', ideal: 100 })).toBeNull();
    expect(bothLim({ share: 'Work', qty: '2', qtyWork: '3', ideal: 100 })).toBeNull();
  });
  it('archived items are left out of the today list', async () => {
    const { needsToday } = await import('@/lib/today');
    const d = (k: string): any[] => (k === 'bud' ? [{ id: 1, name: 'Rent', rec: 'Monthly', mday: 30, arch: true }, { id: 2, name: 'Wifi', rec: 'Monthly', mday: 30 }] : []);
    expect(needsToday(d, '2026-10-30').map((x) => x.title)).toEqual(['Wifi']);
  });
  it('Budget and the category ticks draw', async () => {
    const { Budget, Categories } = await import('@/components/pages/finance');
    expect(renderToString(h(Budget))).toBeTruthy();
    expect(renderToString(h(Categories))).toContain('selck');
  });
});
describe('Docs: All / Personal / Work', () => {
  it('has the tabs, and asks Related to only on custom documents', async () => {
    const { Docs } = await import('@/components/pages/docs');
    const html = renderToString(h(Docs));
    expect(html).toContain('Personal');
    expect(html).toContain('Aadhaar Card');
    const { C } = await import('@/lib/config');
    expect(C.cdoc.f.some((f) => f.n === 'share')).toBe(true);
    expect(C.cdoc.f.find((f) => f.n === 'dtype')!.hide).toBe(true);
    for (const k of ['cdoc', 'adh', 'psp']) { expect(C[k].f.some((f) => f.n === 'inBud'), k).toBe(true); expect(C[k].f.some((f) => f.n === 'buds'), k).toBe(false); }
    // the rest are personal documents: never asked, never work
    for (const k of ['adh', 'pan', 'vid', 'bcert', 'dlc', 'psp', 'msh']) expect(C[k].f.some((f) => f.n === 'share'), k).toBe(false);
  });
  it('a document is still titled by its own details, not Related to', async () => {
    const { C } = await import('@/lib/config');
    expect(C.adh.name).toBe('no');
    expect(C.pan.name).toBe('no');
    expect(C.psp.name).toBe('no');
    expect(C.adh.f[0].n).toBe('no');
  });
});
describe('Usage recurring on demand', () => {
  it('is an option, with no cost per use and nothing changed by a habit', async () => {
    const { C } = await import('@/lib/config');
    expect(C.bud.f.find((f) => f.n === 'use')!.o).toContain('On demand');
    const { costPerUse, habBudgetPatch, habitFromBudget } = await import('@/lib/habbudget');
    const b = { rec: 'Monthly', use: 'On demand', lim: 500 };
    expect(costPerUse(b)).toBe(0);
    expect(habBudgetPatch(b, { rec: 'Daily' })).toBeNull();
    expect(habitFromBudget(b).rec).toBe('Daily');
    expect(habitFromBudget(b, { rec: 'Weekly' }).rec).toBe('Weekly');
  });
});
describe('budget bulk edit', () => {
  it('changes only what was picked', async () => {
    const { bulkChanges } = await import('@/components/BulkBudget');
    expect(bulkChanges({})).toEqual({});
    expect(bulkChanges({ ctype: 'Fixed cost', material: ' Steel ', color: '' })).toEqual({ ctype: 'Fixed cost', material: ['Steel'] });
    expect(bulkChanges({ material: 'Steel, Wood,steel' })).toEqual({ material: ['Steel', 'Wood'] });
    expect(bulkChanges({ material: '-' })).toEqual({ material: [] });
  });
  it('joins category and sub-category, and clears dates the new repeat no longer uses', async () => {
    const { bulkChanges } = await import('@/components/BulkBudget');
    expect(bulkChanges({ cat: 'Logistics', sub: 'Repair' })).toEqual({ cat: 'Logistics › Repair' });
    expect(bulkChanges({ cat: 'Logistics', sub: '' })).toEqual({ cat: 'Logistics' });
    expect(bulkChanges({ rec: 'Daily' })).toEqual({ rec: 'Daily', days: [], mday: '', ymon: '' });
    expect(bulkChanges({ rec: 'Monthly' })).toEqual({ rec: 'Monthly', days: [], ymon: '' });
    expect(bulkChanges({ rec: 'Weekly' })).toEqual({ rec: 'Weekly', mday: '', ymon: '' });
    expect(bulkChanges({ use: 'On demand' })).toEqual({ use: 'On demand', useDays: [] });
  });
  it('handles stock, merchants and season as their real types', async () => {
    const { bulkChanges } = await import('@/components/BulkBudget');
    expect(bulkChanges({ stock: 'In stock' })).toEqual({ stock: true });
    expect(bulkChanges({ stock: 'Out of stock' })).toEqual({ stock: false });
    expect(bulkChanges({ season: 'Winter' })).toEqual({ season: ['Winter'] });
    expect(bulkChanges({ season: '-' })).toEqual({ season: [] });
  });
  it('draws', async () => {
    const { BulkBudget } = await import('@/components/BulkBudget');
    expect(renderToString(h(BulkBudget, { rows: [{ id: 1 }], onDone() {} }))).toContain('✏️ Edit');
  });
});
describe('Docs in Work', () => {
  it('shows only custom documents', async () => {
    const { DocsSide } = await import('@/components/pages/docs');
    const work = renderToString(h(DocsSide, { side: 'work' }));
    expect(work).toContain('My Documents');
    expect(work).not.toContain('Aadhaar Card');
    expect(renderToString(h(DocsSide, { side: 'life' }))).toContain('Aadhaar Card');
  });
});
describe('questions shown only for certain answers', () => {
  it('tick boxes can be hidden too: every showWhen checkbox is marked in its form', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('components/Crud.tsx', 'utf8')).toContain("<label key={f.n} data-f={f.n} className={f.mini ? 'fcheck mini' : 'fcheck'}>");
    expect(readFileSync('app/material.css', 'utf8')).toContain('form [data-f][hidden]{display:none!important}');
  });
});
describe('voice notes', () => {
  it('format lengths, and draw the recorder and player', async () => {
    const { fmtSecs, VoicePlayer, VoiceRecorder } = await import('@/components/VoiceNotes');
    expect(fmtSecs(5)).toBe('0:05');
    expect(fmtSecs(605)).toBe('10:05');
    const { Notes } = await import('@/components/pages/notes');
    const list = store.list;
    store.list = (k: string) => (k === 'note' ? [] : list(k));
    expect(renderToString(h(Notes))).toBeTruthy();
    store.list = list;
    expect(renderToString(h(VoiceRecorder, { onDone() {} }))).toContain('Record voice note');
    expect(renderToString(h(VoicePlayer, { clip: { id: 'v', name: 'x', type: 'audio/webm', secs: 65 } }))).toContain('1:05');
  });
  it('are kept when a backup is restored, and left out of print', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('lib/backup.ts', 'utf8')).toContain('audio');
    expect(readFileSync('lib/print.ts', 'utf8')).toContain('.voice-clip');
  });
});
describe('Unassigned', () => {
  const F = (x: any) => x;
  it('labels blank fields for filtering, and only blank ones', async () => {
    const { valuesOf } = await import('@/components/Crud');
    const sel = F({ n: 'cat', t: 'select' }), tags = F({ n: 'tags', t: 'tags' });
    expect(valuesOf(sel, {})).toEqual(['Unassigned']);
    expect(valuesOf(sel, { cat: '' })).toEqual(['Unassigned']);
    expect(valuesOf(sel, { cat: 'Bills' })).toEqual(['Bills']);
    expect(valuesOf(tags, { tags: [] })).toEqual(['Unassigned']);
    expect(valuesOf(tags, { tags: ['a'] })).toEqual(['a']);
  });
  it('tick boxes stay Yes or No', async () => {
    const { valuesOf } = await import('@/components/Crud');
    expect(valuesOf(F({ n: 'stock', t: 'checkbox' }), {})).toEqual(['No']);
  });
  it('a question that does not apply to the row is not unassigned', async () => {
    const { isUnassigned } = await import('@/components/Crud');
    const days = F({ n: 'days', t: 'multi', showWhen: ['rec', ['Weekly']] });
    expect(isUnassigned(days, { rec: 'Monthly' })).toBe(false);
    expect(isUnassigned(days, { rec: 'Weekly' })).toBe(true);
    const wcat = F({ n: 'wcat', t: 'select', showWhen: [['cat', ['Work']], ['biz', ['*']]] });
    expect(isUnassigned(wcat, { cat: 'Home' })).toBe(false);
    expect(isUnassigned(wcat, { cat: 'Work' })).toBe(true);
    expect(isUnassigned(wcat, { biz: ['1'] })).toBe(true);
    const off = F({ n: 'x', t: 'select', showWhen: ['isSw', ['on']] });
    expect(isUnassigned(off, { isSw: false })).toBe(false);
    expect(isUnassigned(off, { isSw: true })).toBe(true);
    expect(isUnassigned(F({ n: 'area', t: 'select', hideWhen: ['share', ['Work']] }), { share: 'Work' })).toBe(false);
  });
  it('never marks numbers kept hidden, photos or worked-out values', async () => {
    const { isUnassigned } = await import('@/components/Crud');
    for (const f of [{ n: 'no', mask: 1 }, { n: 'pic', t: 'file' }, { n: 'pw', t: 'password' }, { n: 'x', derive: () => '' }]) expect(isUnassigned(F(f), {})).toBe(false);
  });
});
describe('software that is also a vendor', () => {
  it('passes on its details, and leaves a website the vendor already has', async () => {
    const { vendorFromSoftware } = await import('@/components/pages/lists');
    const s = { name: 'Canva', plat: ['Web application'], wurl: 'https://canva.com', share: 'Both', biz: ['7'] };
    expect(vendorFromSoftware(s)).toEqual({ name: 'Canva', isSw: true, plat: ['Web application'], share: 'Both', biz: ['7'], web: 'https://canva.com' });
    expect(vendorFromSoftware(s, { web: 'https://x.com' })).not.toHaveProperty('web');
    expect(vendorFromSoftware({ name: 'A' })).toEqual({ name: 'A', isSw: true, plat: [], share: 'Personal', biz: [] });
  });
  it('the question is in the form, and the Software page draws', async () => {
    const { C } = await import('@/lib/config');
    expect(C.sw.f.find((f) => f.n === 'isVen')?.l).toBe('Is it a vendor also?');
    const { Software } = await import('@/components/pages/lists');
    expect(renderToString(h(Software))).toBeTruthy();
  });
});
describe('totals and budget cards', () => {
  it('totals have tidy headings', async () => {
    const { totalLabel } = await import('@/components/Crud');
    expect(totalLabel('Ideal price (best product)')).toBe('Ideal price');
    expect(totalLabel('Total amount')).toBe('Amount');
    expect(totalLabel('Minimum price (need basis, cheapest)')).toBe('Minimum price');
    expect(totalLabel('Duration')).toBe('Duration');
  });
});
describe('variable costs follow active customers', () => {
  it('totals qty × price × customers', async () => {
    const { variableLim } = await import('@/components/pages/finance');
    const r = { ctype: 'Variable cost', share: 'Work', qty: '2', ideal: 50 };
    expect(variableLim(r, 100)).toBe(10000);
    expect(variableLim({ ...r, cur: 40 }, 100)).toBe(8000);
    expect(variableLim({ ...r, qty: '' }, 10)).toBe(500);
  });
  it('leaves everything else alone', async () => {
    const { variableLim } = await import('@/components/pages/finance');
    const r = { ctype: 'Variable cost', share: 'Work', qty: '2', ideal: 50 };
    expect(variableLim({ ...r, ctype: 'Fixed cost' }, 100)).toBeNull();
    expect(variableLim({ ...r, ctype: '' }, 100)).toBeNull();
    expect(variableLim(r, 0)).toBeNull();
    expect(variableLim({ ...r, share: 'Personal' }, 100)).toBeNull();
    expect(variableLim({ ...r, ideal: 0 }, 100)).toBeNull();
  });
  it('a Both item multiplies only its work quantity', async () => {
    const { variableLim } = await import('@/components/pages/finance');
    expect(variableLim({ ctype: 'Variable cost', share: 'Both', qty: '2', qtyWork: '1', ideal: 100 }, 10)).toBe(1200);
  });
});
describe('the active customers box', () => {
  it('asks for the number, then says how totals are worked out', async () => {
    const { CustomerBar } = await import('@/components/pages/finance');
    expect(renderToString(h(CustomerBar, { value: 0, variable: 3, onSave() {} }))).toContain('Active customers');
    expect(renderToString(h(CustomerBar, { value: 100, variable: 3, onSave() {} }))).toContain('qty × price × ');
  });
});
describe('Add in budget? on a document', () => {
  it('makes a linked budget item named after it, with its cost', async () => {
    const { budgetFromDoc } = await import('@/components/pages/docs');
    expect(budgetFromDoc('adh', { id: 5, no: '123412341234', budCost: 50 }, 9)).toMatchObject({ id: 9, name: 'Aadhaar Card ••••••••1234', share: 'Personal', rec: 'One-time', ideal: 50, lim: 50, docs: ['adh:5'], madeByDoc: true });
    expect(budgetFromDoc('cdoc', { id: 6, title: 'Car insurance', share: 'Work', biz: ['7'] }, 9)).toMatchObject({ name: 'Car insurance', share: 'Work', biz: ['7'] });
    expect(budgetFromDoc('cdoc', { id: 6, title: 'X' }, 9)).not.toHaveProperty('lim');
  });
});
describe('cost breakdown', () => {
  it('a weekly cost shows its month as 4 weeks', async () => {
    const { costBreakdown } = await import('@/components/pages/finance');
    const rows = costBreakdown({ rec: 'Weekly', lim: 4200 });
    expect(rows[0]).toEqual(['Per month', 16800]);
    expect(rows.find(([l]) => l === 'Per day')![1]).toBe(600);
    expect(costBreakdown({ rec: 'Monthly', lim: 3000 }).filter(([l]) => l === 'Per month')).toEqual([]);
  });
});
describe('cost per month', () => {
  it('converts each repeat, and leaves one-time costs out', async () => {
    const { monthlyCost } = await import('@/components/pages/finance');
    expect(monthlyCost({ rec: 'Monthly', lim: 500 })).toBe(500);
    expect(monthlyCost({ rec: 'Weekly', lim: 4200 })).toBe(16800);
    expect(monthlyCost({ rec: 'Daily', lim: 100 })).toBe(3000);
    expect(monthlyCost({ rec: 'Quarterly', lim: 900 })).toBeCloseTo(300);
    expect(monthlyCost({ rec: 'Yearly', lim: 1200 })).toBeCloseTo(100);
    expect(monthlyCost({ rec: 'Every 5 years', lim: 6000 })).toBeCloseTo(100);
    expect(monthlyCost({ rec: 'One-time', lim: 5000 })).toBe(0);
    expect(monthlyCost({ lim: 300 })).toBe(300);
    expect(monthlyCost({ rec: 'Monthly' })).toBe(0);
  });
});
