// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }],
  plc: [{ id: 5, title: 'Home' }],
  metro: [{ id: 1, name: 'MG Road', lines: ['Yellow Line'], xchg: false, sect: '10' }],
  room: [{ id: 2, name: 'Home office', rtype: 'Home office', plc: '5', floor: '1st' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('metro stations ask where they are; rooms are the rooms of your places (which place, floor, size; type no longer asked)', () => {
  expect(C.metro.sections![0][1]).toEqual(['name', 'eclass', 'status', 'lines', 'mtype', 'xchg', 'parking', 'addr', 'city', 'state', 'country', 'pin', 'sect', 'road']);
  expect([C.metro.unique, C.metro.uniqueIn]).toEqual(['name', 'city']);
  expect(C.room.sections).toEqual([['📝 Main', ['name', 'plc', 'floor', 'size']], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]]);
  expect(C.room.f.find((f) => f.n === 'rtype')!.o).toEqual(expect.arrayContaining(['Bedroom', 'Kitchen', 'Home office']));
  expect(C.room.f.find((f) => f.n === 'plc')).toMatchObject({ t: 'ref', ref: 'plc' });
  expect([C.room.unique, C.room.uniqueIn]).toEqual(['name', 'plc']);
  expect(C.room.f.some((f) => ['addr', 'rent', 'sect'].includes(f.n))).toBe(false);
});

it('Places has 🚇 Metro stations (on the sector page too) and 🛏️ Rooms (by the place they are in)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  for (const k of ['metro', 'room', 'sect']) localStorage.setItem(`lifemgr-view-${k}`, 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/🚇 Metro stations \(1\)/).click(); });
  expect(el.textContent).toContain('Yellow Line');
  await act(async () => { tab(/🛏️ Rooms \(1\)/).click(); });
  const row = el.querySelector('tbody tr')!.textContent || '';
  expect(row).toContain('Home office');
  expect(row).toContain('Home');
  expect([...el.querySelectorAll('thead th')].some((th) => /Distance/.test(th.textContent || ''))).toBe(false);
  await act(async () => { tab(/Sector/).click(); });
  await act(async () => { (el.querySelector('tbody td.tname .name-open') as HTMLButtonElement).click(); });
  const page = el.ownerDocument.querySelector('.sect-page')!.textContent || '';
  expect(page).toContain('METRO STATIONS');
  expect(page).not.toContain('ROOMS');
});
