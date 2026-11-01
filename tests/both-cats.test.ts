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
  // an expense is Personal, Group or Work; a budget can also be for Both
  if (k === 'bud') {
    const both = await pick('Both');
    expect(both).toContain('Groceries');
    expect(both).toContain('Marketing');
  }
  const work = await pick('Work');
  expect(work).toContain('Marketing');
  expect(work).not.toContain('Groceries');
  const life = await pick('Personal');
  expect(life).toContain('Groceries');
  expect(life).not.toContain('Marketing');
  if (k === 'bud') expect(await pick('Both')).toContain('Marketing');
});

it('a category in both lists keeps the sub-categories of each', async () => {
  const { bothCats } = await import('@/lib/config');
  const office = bothCats((k) => rows[k] || []).find((c: any) => c.name === 'Office');
  expect(office.subs).toContain('Rent');
});
