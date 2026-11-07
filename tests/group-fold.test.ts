// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a group card (By category, By area…) folds to its heading and opens again', async () => {
  const { GroupedCards } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  const rows = [{ id: 1, name: 'Milk', cat: 'Food' }, { id: 2, name: 'Netflix', cat: 'Fun' }];
  await act(async () => { createRoot(el).render(h(GroupedCards as any, { k: 'bud', rows, none: 'None', groupOf: (r: any) => r.cat, onOpen() {}, img: () => null })); });
  const card = (t: string) => [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes(t))!;
  expect(card('Food').textContent).toContain('Milk');
  const fold = card('Food').querySelector('.grp-fold') as HTMLElement;
  await act(async () => { fold.click(); });
  expect(card('Food').textContent).not.toContain('Milk');
  expect(card('Fun').textContent).toContain('Netflix');
  await act(async () => { (card('Food').querySelector('.grp-fold') as HTMLElement).click(); });
  expect(card('Food').textContent).toContain('Milk');
});

it('a sub-category can have its own icon, shown wherever it appears', async () => {
  const { catIcon, catLabel } = await import('@/lib/categories');
  const cats = [{ id: 1, name: 'Food', icon: '🍔', subs: ['Groceries', 'Dining'], subIc: { Groceries: '🛒' } }];
  expect(catIcon(cats, 'Food › Groceries')).toBe('🛒');
  expect(catIcon(cats, 'Food › Dining')).toBe('🍔');
  expect(catLabel(cats, 'Food › Groceries')).toBe('🛒 Groceries (🍔 Food)');
  const { C } = await import('@/lib/config');
  for (const k of ['fcat', 'bcat', 'wcat', 'rcat', 'pcat']) expect(C[k].f.some((f) => f.n === 'photo')).toBe(true);
});
