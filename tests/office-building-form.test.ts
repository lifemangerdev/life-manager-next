// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram', photo: { id: 'x' }, pin: '122002' }, { id: 11, name: 'DLF Phase 3', city: 'Gurugram' }],
  bldg: [{ id: 20, name: 'Tower B', sect: '10', orgs: ['31', '32'] }, { id: 21, name: 'Edge Tower', sect: ['10', '11'] }],
  ven: [{ id: 30, name: 'Acme', bldg: '20' }, { id: 31, name: 'Globex' }, { id: 32, name: 'Moved Co', bldg: '99' }],
};
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('office building form: Main (name, photos, address, Google Maps location, sector, road, companies) and Other (notes)', () => {
  // photos (the cover and more) in Main, right after the name
  expect(C.bldg.sections).toEqual([['📝 Main', ['name', 'eclass', 'status', 'dev', 'pstat', 'photo', 'addr', 'city', 'state', 'country', 'pin', 'sect', 'road', 'orgs']], ['🕘 Working days & timings', ['wdays', 'diffHours', 'tOpen', 'tClose', 'hMon', 'hTue', 'hWed', 'hThu', 'hFri', 'hSat', 'hSun']], ['🗂️ Other', ['__pics', 'notes']]]);
  // one or several sectors, searched and picked; at least one
  expect(C.bldg.f.find((f) => f.n === 'sect')).toMatchObject({ t: 'ref', ref: 'sect', many: true, search: true });
  expect(C.bldg.f.find((f) => f.n === 'sect')!.opt).toBeFalsy();
  expect(C.bldg.f.find((f) => f.n === 'road')).toMatchObject({ t: 'ref', ref: 'road' });
  expect(C.bldg.f.find((f) => f.n === 'orgs')).toMatchObject({ t: 'ref', ref: 'ven', many: true, search: true });
  expect(C.bldg.f.some((f) => f.n === 'btype')).toBe(false);
});

it('companies: picked on the building or naming it themselves; one moved elsewhere drops off', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-bldg', 'table'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/Sector/).click(); });
  // Sector 24 has both (an old single-sector one and one in two sectors); DLF Phase 3 the two-sector one
  const sRow = (n: string) => [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes(n))!.textContent || '';
  expect(sRow('Sector 24')).toContain('🏢 2');
  expect(sRow('DLF Phase 3')).toContain('Edge Tower');
  const heads = [...el.querySelectorAll('thead th')].map((th) => th.textContent || '');
  expect(heads.some((x) => /Photo/.test(x))).toBe(false);
  expect(heads.some((x) => /PIN code/.test(x))).toBe(false);
  await act(async () => { tab(/Office buildings/).click(); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Tower B'))!;
  expect(row.textContent).toContain('Acme');
  expect(row.textContent).toContain('Globex');
  expect(row.textContent).not.toContain('Moved Co');
});

it('a required multi-pick stops saving with nothing picked', async () => {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'bldg', editable: true, empty: 'none', addLabel: 'Add office building' })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add office building/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const req = el.ownerDocument.querySelector('.refms .refms-req') as HTMLInputElement;
  expect(req.required).toBe(true);
  expect(req.value).toBe('');
});
