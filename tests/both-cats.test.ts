// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  fcat: [{ id: 1, name: 'Groceries', icon: '🛒', subs: [] }, { id: 2, name: 'Office', icon: '🪑', subs: ['Home desk'] }],
  bcat: [{ id: 1, name: 'Marketing', icon: '📣', subs: [] }, { id: 2, name: 'Office', icon: '🏢', subs: ['Rent'] }],
  biz: [{ id: 7, name: 'Acme' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

for (const k of ['exp', 'bud']) it(`${k}: the categories follow Related to, with both lists for a budget's Both`, async () => {
  const { FIN_CATS_KEY } = await import('@/lib/categories');
  rows[FIN_CATS_KEY] = rows.fcat;
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k, empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const share = el.querySelector('[name="share"]') as HTMLSelectElement;
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  const pick = async (v: string) => {
    await act(async () => { set.call(share, v); share.dispatchEvent(new Event('change', { bubbles: true })); });
    return (el.querySelector('[data-f="cat"]') as HTMLElement).textContent!;
  };
  // an expense is Personal, Group or Work; a budget for Both has a category for each side
  if (k === 'bud') {
    const both = await pick('Both');
    expect(both).toContain('Category for personal');
    expect(both).toContain('Groceries');
    expect(both).not.toContain('Marketing');
    const work = el.querySelector('[data-f="catWork"]') as HTMLElement;
    expect(work.hidden).toBe(false);
    expect(work.textContent).toContain('Category for work');
    expect(work.textContent).toContain('Marketing');
    expect(work.textContent).not.toContain('Groceries');
  }
  const work = await pick('Work');
  expect(work).toContain('Marketing');
  expect(work).not.toContain('Groceries');
  const life = await pick('Personal');
  expect(life).toContain('Groceries');
  expect(life).not.toContain('Marketing');
  expect(life).not.toContain('Category for personal');
  if (k === 'bud') {
    expect((el.querySelector('[data-f="catWork"]') as HTMLElement).hidden).toBe(true);
    await pick('Both');
    expect((el.querySelector('[data-f="catWork"]') as HTMLElement).hidden).toBe(false);
  }
});

it('a category in both lists keeps the sub-categories of each', async () => {
  const { bothCats } = await import('@/lib/config');
  const office = bothCats((k) => rows[k] || []).find((c: any) => c.name === 'Office');
  expect(office.subs).toContain('Rent');
});

it('an expense in either of a Both budget\'s categories counts towards it', async () => {
  const { catBudget } = await import('@/components/pages/finance');
  const b = { id: 1, cat: 'Groceries', catWork: 'Marketing' };
  expect(catBudget('Groceries', [b])).toBe(b);
  expect(catBudget('Marketing', [b])).toBe(b);
  expect(catBudget('Marketing › Ads', [b])).toBe(b);
  expect(catBudget('Rent', [b])).toBeUndefined();
});
