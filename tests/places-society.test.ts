// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  plc: [{ id: 1, title: 'Maple House', ptype: 'House', status: 'Visited' }, { id: 2, title: 'City Library', ptype: 'Co-study place', status: 'Visited' }],
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }],
  road: [{ id: 30, name: 'MG Road', city: 'Gurugram', sects: ['10'] }],
  soc: [{ id: 40, name: 'Belvedere Park', sect: '10', road: '30', towers: 12, flats: 600, rtype: 'Apartment / Condo › High-rise apartment', rchar: ['Standard', 'Senior living'] }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a residential has a type and who it\'s for, and is in a sector / locality and on a road', () => {
  expect(C.soc.f.map((f) => f.n)).toEqual(['name', 'eclass', 'status', 'dev', 'pstat', 'photo', 'rtype', 'rchar', 'sect', 'road', 'towers', 'flats', 'loc', 'city', 'state', 'country', 'pin', 'notes']);
  // its type (apartments by height) and who it's for (several)
  expect((C.soc.f.find((f) => f.n === 'rtype') as any).opts()).toEqual(['Single-family detached homes', 'Townhomes', { g: 'Apartment / Condo', o: ['Low-rise apartment', 'Mid-rise apartment', 'High-rise apartment'] }, 'Duplex / Triplex / Quadplex', 'Township']);
  expect(C.soc.f.find((f) => f.n === 'rchar')).toMatchObject({ t: 'multi', o: ['Standard', 'Senior living', 'Student living', 'Children living', 'Bachelors'] });
  expect(C.soc.f.find((f) => f.n === 'sect')).toMatchObject({ t: 'ref', ref: 'sect', addNew: 'sector' });
  expect(C.soc.f.find((f) => f.n === 'road')).toMatchObject({ t: 'ref', ref: 'road', addNew: 'road' });
});

it('Places separates residential societies and houses, and each sector lists its societies', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-soc', 'table'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/🏡 Residential Society \(1\)/).click(); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Belvedere Park'))!;
  expect(row.textContent).toContain('Sector 24');
  expect(row.textContent).toContain('MG Road');
  expect(row.textContent).toContain('High-rise apartment');
  expect(row.textContent).toContain('Senior living');
  await act(async () => { tab(/🏠 Residential Houses \(1\)/).click(); });
  expect(el.textContent).toContain('Maple House');
  expect(el.textContent).not.toContain('City Library');
  expect(el.textContent).not.toContain('Belvedere Park');
  const add = [...el.querySelectorAll('button')].find((b) => /^＋ ?Add/.test(b.textContent || ''))!;
  await act(async () => { add.click(); });
  expect(document.querySelector<HTMLInputElement>('[name=ptype]')?.value).toBe('House');
  const cancel = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!;
  await act(async () => { cancel.click(); });
  await act(async () => { tab(/Sector/).click(); });
  expect([...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Sector 24'))!.textContent).toContain('🏡 1 · Belvedere Park');
});
