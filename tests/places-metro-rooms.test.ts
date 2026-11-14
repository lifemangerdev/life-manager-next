// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }],
  metro: [{ id: 1, name: 'MG Road', lines: ['Yellow Line'], xchg: false, sect: '10' }],
  room: [{ id: 2, name: '1RK near Cyber City', rtype: '1 RK', rent: 12000, status: 'Shortlisted', sect: '10' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('metro stations and rooms ask where they are, with their own details, and no duplicate names in a city', () => {
  expect(C.metro.sections![0][1]).toEqual(['name', 'eclass', 'lines', 'mtype', 'xchg', 'parking', 'addr', 'city', 'state', 'country', 'pin', 'sect', 'road']);
  expect(C.room.sections![0][1].slice(0, 11)).toEqual(['name', 'eclass', 'rtype', 'furn', 'for', 'rent', 'dep', 'avail', 'status', 'owner', 'phone']);
  for (const k of ['metro', 'room']) expect([C[k].unique, C[k].uniqueIn], k).toEqual(['name', 'city']);
});

it('Places has 🚇 Metro stations and 🛏️ Rooms tabs; the sector page lists them', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  for (const k of ['metro', 'room', 'sect']) localStorage.setItem(`lifemgr-view-${k}`, 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/🚇 Metro stations \(1\)/).click(); });
  expect(el.textContent).toContain('MG Road');
  expect(el.textContent).toContain('Yellow Line');
  await act(async () => { tab(/🛏️ Rooms \(1\)/).click(); });
  expect(el.textContent).toContain('1RK near Cyber City');
  expect(el.textContent).toContain('Shortlisted');
  await act(async () => { tab(/Sector/).click(); });
  await act(async () => { (el.querySelector('tbody td.tname .name-open') as HTMLButtonElement).click(); });
  const page = el.ownerDocument.querySelector('.sect-page')!.textContent || '';
  expect(page).toContain('METRO STATIONS');
  expect(page).toContain('MG Road');
  expect(page).toContain('ROOMS');
  expect(page).toContain('1RK near Cyber City');
});
