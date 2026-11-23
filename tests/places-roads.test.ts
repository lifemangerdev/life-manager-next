// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }, { id: 11, name: 'DLF Phase 3', city: 'Gurugram' }],
  road: [{ id: 20, name: 'MG Road', city: 'Gurugram', sects: ['10', '11'] }, { id: 21, name: 'NH 48', city: 'Gurugram', sects: ['10'] }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a road has a name, city and the sectors / localities it passes through (several)', () => {
  expect(C.road.f.map((f) => f.n)).toEqual(['name', 'eclass', 'status', 'photo', 'city', 'state', 'country', 'pin', 'start', 'end', 'sects', 'loc', 'tags', 'notes']);
  expect(C.road.f.find((f) => f.n === 'tags')).toMatchObject({ t: 'tags' });
  expect(C.road.f.find((f) => f.n === 'sects')).toMatchObject({ t: 'ref', ref: 'sect', many: true });
});

it('Places has a 🛣️ Roads tab, and each sector lists its roads', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-road', 'table'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  expect(tab(/🛣️ Roads \(2\)/)).toBeTruthy();
  await act(async () => { tab(/Roads/).click(); });
  expect(el.textContent).toContain('MG Road');
  expect(el.textContent).toContain('NH 48');
  // the table has no Photo column
  expect([...el.querySelectorAll('thead th')].some((th) => /Photo/.test(th.textContent || ''))).toBe(false);
  await act(async () => { tab(/Sector/).click(); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Sector 24'))!;
  expect(row.textContent).toContain('🛣️ 2');
  expect(row.textContent).toContain('MG Road, NH 48');
});

it('the road form: Main (name, city, sectors) and Other (photos, Google Maps location, notes)', () => {
  expect(C.road.sections).toEqual([['📝 Main', ['name', 'eclass', 'status', 'start', 'end', 'city', 'state', 'country', 'pin', 'sects']], ['🗂️ Other', ['photo', '__pics', 'loc', 'tags', 'notes']]]);
});

it('adding a road: its sectors / localities are a search box with chips, not a checklist', async () => {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'road', editable: true, empty: 'none', addLabel: 'Add road' })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add road/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const doc = el.ownerDocument;
  expect(doc.querySelector('input[type="checkbox"][name="sects"]')).toBeNull();
  const box = doc.querySelector('input[aria-label^="Search Sectors / localities"]') as HTMLInputElement;
  expect(box).not.toBeNull();
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { box.focus(); set.call(box, 'dlf'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  const opts = [...doc.querySelectorAll('.refms .sug-list li')].map((li) => li.textContent);
  expect(opts).toEqual(['DLF Phase 3 (Gurugram)']);
  await act(async () => { doc.querySelector('.refms .sug-list li')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect([...doc.querySelectorAll('input[type="hidden"][name="sects"]')].map((i) => (i as HTMLInputElement).value)).toEqual(['11']);
  expect(doc.querySelector('.refms-chip')!.textContent).toContain('DLF Phase 3');
});
