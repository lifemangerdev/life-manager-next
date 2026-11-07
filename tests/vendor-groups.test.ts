// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  fcat: [{ id: 1, name: 'Food', icon: '🍔', subs: ['Grocery'] }, { id: 2, name: 'Tech', icon: '💻', subs: [] }],
  ven: [
    { id: 1, name: 'BigBasket', vcat: 'Food › Grocery', share: 'Personal' },
    { id: 2, name: 'Zepto', vcat: 'Food', share: 'Personal', pin: true },
    { id: 3, name: 'Croma', vcat: 'Tech', share: 'Personal' },
    { id: 4, name: 'Local shop', share: 'Personal' },
  ],
  bud: [{ id: 1, name: 'Rice', merch: ['BigBasket', 'zepto'] }, { id: 2, name: 'Headphones', merch: ['Croma'] }, { id: 3, name: 'Old', merch: ['Local shop'], arch: true }, { id: 4, name: 'Jute bag', cat: 'Home' }],
  // bought there, counted towards the Jute bag budget, though the budget doesn't name it as a merchant
  exp: [{ id: 1, merch: 'Local shop', bud: 4, amt: 200, date: '2026-11-01' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('vendors by category, preferred (⭐) ones first, starred right there', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Vendors } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Vendors)); });
  await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => /By category/.test(b.textContent || '')) as HTMLElement).click(); });
  const groups = [...el.querySelectorAll('.role-c')].map((g) => [g.querySelector('h4')!.textContent, [...g.querySelectorAll('.role-n')].map((n) => n.lastElementChild!.textContent)]);
  expect(groups).toEqual([['🍔 Food 2 · ⭐ 1', ['Zepto', 'BigBasket']], ['💻 Tech 1', ['Croma']], ['No category 1', ['Local shop']]]);
  patch.mockClear();
  await act(async () => { (el.querySelector('[aria-label="Mark preferred Croma"]') as HTMLElement).click(); });
  expect(patch.mock.calls.filter((c) => 'pref' in c[2]).map((c) => [c[0], c[1], c[2].pref])).toEqual([['ven', 3, true]]);
  // by budget item: a vendor under every item they sell, preferred first (Zepto was pinned 📌 before, so it counts)
  await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => /By item/.test(b.textContent || '')) as HTMLElement).click(); });
  const items = [...el.querySelectorAll('.role-c')].map((g) => [g.querySelector('h4')!.textContent, [...g.querySelectorAll('.role-n')].map((n) => n.lastElementChild!.textContent)]);
  expect(items).toEqual([['🎯 Headphones 1', ['Croma']], ['🎯 Jute bag 1', ['Local shop']], ['🎯 Rice 2 · ⭐ 1', ['Zepto', 'BigBasket']]]);
  await act(async () => { root.unmount(); });
});
