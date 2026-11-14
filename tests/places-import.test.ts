// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { buildRows, matchField, rowsFromPaste, sheetCsvUrl } from '@/lib/importRows';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }], hotel: [{ id: 1, name: 'Oberoi', city: 'Gurugram' }] };
const added: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add(k: string, r: any) { added.push([k, r]); }, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('matches column headings to fields, reads pasted cells and Google Sheets links', () => {
  expect(matchField('hotel', 'Hotel')).toBe('name');
  expect(matchField('hotel', '⭐ Star rating')).toBe('stars');
  expect(matchField('hotel', 'In sector / locality')).toBe('sect');
  expect(matchField('hotel', 'city')).toBe('city');
  expect(matchField('hotel', 'Something else')).toBe('');
  expect(rowsFromPaste('Hotel\tCity\nTaj\tGurugram\n')).toEqual([['Hotel', 'City'], ['Taj', 'Gurugram']]);
  expect(rowsFromPaste('Hotel,City\n"Taj, Palace",Delhi')).toEqual([['Hotel', 'City'], ['Taj, Palace', 'Delhi']]);
  expect(sheetCsvUrl('https://docs.google.com/spreadsheets/d/ABC123/edit#gid=42')).toBe('https://docs.google.com/spreadsheets/d/ABC123/export?format=csv&gid=42');
  const { rows, skipped } = buildRows('hotel', [['Taj', 'Gurugram', '5 star', 'yes'], ['oberoi', 'Gurugram', '', ''], ['', 'x', '', '']], ['name', 'city', 'stars', 'parking'], data.hotel, () => 'id');
  expect(rows).toEqual([{ name: 'Taj', city: 'Gurugram', stars: '5 star' }]);
  expect(skipped).toBe(2);
});

it('📥 Import in a Places tab: paste cells, check the columns, add (a new sector is added too)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Hotels/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /📥 Import/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const doc = el.ownerDocument;
  const ta = doc.querySelector('.imp textarea') as HTMLTextAreaElement;
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  await act(async () => { set.call(ta, 'Hotel\tCity\tIn sector / locality\nTaj\tGurugram\tSector 24\nLeela\tGurugram\tSector 99\nOberoi\tGurugram\t'); ta.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { ([...doc.querySelectorAll('.imp button')].find((b) => /Next/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(doc.body.textContent).toContain('2 to add · 1 skipped');
  await act(async () => { ([...doc.querySelectorAll('.imp button')].find((b) => b.textContent === 'Add 2') as HTMLButtonElement).click(); });
  const hotels = added.filter(([k]) => k === 'hotel').map(([, r]) => r);
  expect(hotels.map((r) => r.name)).toEqual(['Taj', 'Leela']);
  expect(hotels[0].sect).toBe('10');
  const newSect = added.find(([k]) => k === 'sect')![1];
  expect(newSect.name).toBe('Sector 99');
  expect(hotels[1].sect).toBe(String(newSect.id));
  expect(doc.body.textContent).toContain('Added 2 ✓');
});
