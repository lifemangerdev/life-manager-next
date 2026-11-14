// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  ctag: [{ id: 1, name: 'urgent', icon: '🔥' }],
  exp: [{ id: 2, amt: 10, tags: ['urgent', 'family'] }, { id: 3, amt: 5, tags: ['#urgent'] }],
  road: [{ id: 4, name: 'MG Road', tags: ['traffic'] }],
};
const added: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add(k: string, r: any) { added.push([k, r]); }, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Lists has a 🔖 Custom tags page: each tag shows where it’s used, and tags used elsewhere can be added in one go', async () => {
  expect(NAV.find((n) => n.k === 'lists')!.subs.some((s) => s.k === 'tags' && s.t === 'Custom tags')).toBe(true);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-ctag', 'table');
  const { CustomTags, tagUses } = await import('@/components/pages/lists');
  const u = tagUses(store.list);
  expect([...u.get('urgent')!.where.entries()]).toEqual([['Expenses', 2]]);
  expect([...u.get('traffic')!.where.entries()]).toEqual([['Roads', 1]]);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(CustomTags)); });
  expect(el.textContent).toContain('Expenses · 2');
  expect(el.textContent).toContain('2 tags already used but not here: #family, #traffic');
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '＋ Add all 2') as HTMLButtonElement).click(); });
  expect(added.map(([k, r]) => [k, r.name])).toEqual([['ctag', 'family'], ['ctag', 'traffic']]);
});

it('every Tags box suggests the custom tags first', async () => {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'road', editable: true, empty: 'none', addLabel: 'Add road' })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add road/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const box = el.ownerDocument.querySelector('[data-chips="tags"] input') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { box.focus(); set.call(box, 'urg'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(el.ownerDocument.body.textContent).toContain('🔥 Custom tag');
});
