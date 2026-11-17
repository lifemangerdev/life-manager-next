// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  role: [{ id: 1, name: 'Head chef', need: 2, side: 'Professional' }],
  con: [{ id: 5, name: 'Ravi', desig: ['Head chef'] }, { id: 6, name: 'Asha', desig: ['Cashier', 'head chef'] }],
  ven: [{ id: 9, name: 'WeWork' }],
  cowork: [{ id: 1, name: 'WeWork Cyber Hub', brand: 'wework' }, { id: 2, name: 'Awfis UV', brand: 'Awfis' }],
};
const added: any[] = [], patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🧑‍💼 Lists › Roles: in every mode (a role can be personal too); people with the designation, and how many to hire', async () => {
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'role')!.hideIn).toBeUndefined();
  expect(C.con.f.find((f) => f.n === 'desig')!.from?.[0]).toEqual(['role', 'name']);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-role', 'table');
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Roles)); });
  expect(el.textContent).toContain('Ravi');
  expect(el.textContent).toContain('2 of 2');
  // 🧑‍💼 a designation only on contacts (Cashier) is added as a role
  expect(added.filter(([k]) => k === 'role').map(([, r]) => r.name)).toEqual(['Cashier']);
});

it('🏷️ a co-working space’s Brand / operator is an organization; brands typed before are linked by name (or added)', async () => {
  expect(C.cowork.f.find((f) => f.n === 'brand')).toMatchObject({ t: 'ref', ref: 'ven', search: true, addNew: 'organization' });
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  expect(patches).toEqual(expect.arrayContaining([['cowork', 1, { brand: '9' }]]));
  const awfis = added.find(([k, r]) => k === 'ven' && r.name === 'Awfis');
  expect(awfis).toBeTruthy();
  expect(patches).toEqual(expect.arrayContaining([['cowork', 2, { brand: String(awfis![1].id) }]]));
});
