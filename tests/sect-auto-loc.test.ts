// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 1, name: 'Sector 24', city: 'Gurugram' }, { id: 2, name: 'Has Address', city: 'Gurugram', loc: 'Somewhere' }, { id: 3, name: 'Unknown Place', city: 'Gurugram' }],
};
const patches: any[] = [];
const store: any = { S: { prof: { gmapsKey: 'KEY' } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('sectors without an Address get a Google Maps link found from "name, city", then their empty region fields', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { setMapsKey } = await import('@/lib/geo'); setMapsKey('KEY');
  const asked: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (u: string, o: any) => {
    const b = JSON.parse(o?.body || '{}');
    // (the Borders column looks sectors up too, for their position; only the address lookups ask for the place id)
    if (String(u).endsWith('searchText')) { if (String(o.headers['X-Goog-FieldMask']).includes('places.id')) asked.push(b.textQuery); return { ok: true, json: async () => ({ places: b.textQuery === 'Sector 24, Gurugram' ? [{ id: 'PID', location: { latitude: 28.49, longitude: 77.09 } }] : [] }) }; }
    // the nearest place to those coordinates: its address parts
    return { ok: true, json: async () => ({ places: [{ addressComponents: [{ longText: 'Haryana', types: ['administrative_area_level_1'] }, { longText: 'India', types: ['country'] }, { longText: '122002', types: ['postal_code'] }, { longText: 'Gurugram', types: ['locality'] }] }] }) };
  }));
  localStorage.removeItem('lifemgr-sect-loc-tried');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Sector/.test(b.textContent || '')) as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 60)); });
  expect(asked).toEqual(['Sector 24, Gurugram', 'Unknown Place, Gurugram']); // not the one with an Address
  expect(patches).toContainEqual(['sect', 1, { loc: 'https://www.google.com/maps/search/?api=1&query=28.49,77.09&query_place_id=PID' }]);
  expect(patches).toContainEqual(['sect', 1, { state: 'Haryana', country: 'India', pin: '122002' }]); // typed city kept
  // tried once: opening the tab again doesn't ask Google again
  asked.length = 0;
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Places/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Sector/.test(b.textContent || '')) as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 40)); });
  expect(asked).toEqual([]);
  vi.unstubAllGlobals();
});
