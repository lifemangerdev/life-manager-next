// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const data: Record<string, any[]> = {
  role: [], con: [{ id: 10, name: 'Raju', desig: ['Head chef'] }, { id: 11, name: 'Asha', desig: [] }],
  ven: [{ id: 1, name: 'Fresh Mart', bnature: 'Cloud kitchen' }], biz: [{ id: 7, name: 'Owala Kitchen', bnature: 'Retailer' }], bnat: [],
};
const ops: any[] = [];
const store: any = { S: { prof: {}, me: {}, roleSeen: ['head chef'] }, list: (k: string) => data[k] || [], add: (k: string, r: any) => ops.push(['add', k, r]), del() {}, patch: (k: string, id: any, ch: any) => ops.push(['patch', k, id, ch]), setKey: (k: string, v: any) => { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('🗑️ a deleted role isn’t added back from a contact’s designation', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Roles)); });
  expect(ops.filter(([op, k]) => op === 'add' && k === 'role')).toEqual([]); // "Head chef" was seen before (then deleted)
});

it('➕ a role’s page: pick an existing contact to give them that designation', async () => {
  data.role = [{ id: 1, name: 'Head chef', share: 'Work' }];
  localStorage.setItem('lifemgr-view-role', 'table');
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Roles)); });
  const cell = [...el.querySelectorAll('td')].find((t) => /Head chef/.test(t.textContent || '')) as HTMLElement;
  await act(async () => { (cell.querySelector('.name-open') as HTMLButtonElement).click(); });
  const box = document.querySelector('.role-pick [role="combobox"]') as HTMLInputElement;
  await act(async () => { box.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  const opt = [...document.querySelectorAll('.role-pick [role="option"]')].find((o) => /Asha/.test(o.textContent || '')) as HTMLElement;
  expect([...document.querySelectorAll('.role-pick [role="option"]')].some((o) => /Raju/.test(o.textContent || ''))).toBe(false);
  await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect(ops.at(-1)).toEqual(['patch', 'con', 11, expect.objectContaining({ desig: ['Head chef'] })]);
});

it('🏭 Lists › Business natures (Work): starts with the usual ones and those in use; offered on organizations', async () => {
  const { C, NAV } = await import('@/lib/config');
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'bnat')).toMatchObject({ t: 'Business natures', scope: 'work' });
  expect(C.ven.f.find((f) => f.n === 'bnature')!.from![0]).toEqual(['bnat', 'name']);
  ops.length = 0;
  const { BusinessNatures } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(BusinessNatures)); });
  const added = ops.filter(([op, k]) => op === 'add' && k === 'bnat').map(([, , r]) => r.name);
  expect(added).toEqual(expect.arrayContaining(['Manufacturer', 'Retailer', 'Cloud kitchen']));
});

it('💼 Work mode hides Weaknesses and Bags, and their overview cards', async () => {
  const { NAV } = await import('@/lib/config');
  const subs = NAV.find((n) => n.k === 'lists')!.subs;
  expect(subs.find((s) => s.k === 'weak')!.hideIn).toBe('work');
  expect(subs.find((s) => s.k === 'bag')!.hideIn).toBe('work');
  const { ListsOverview } = await import('@/components/pages/lists');
  const html = renderToString(h(ListsOverview));
  expect(html).not.toContain('Weaknesses'); expect(html).not.toContain('Bags (Storage)');
  scope = 'life';
  const html2 = renderToString(h(ListsOverview));
  expect(html2).toContain('Weaknesses'); expect(html2).toContain('Bags (Storage)');
  scope = 'work';
});
