// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';
import { nearestOf } from '@/lib/distance';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const coords: Record<string, [number, number]> = { 'Sector 24, Gurugram': [28.49, 77.09], 'DLF Phase 3, Gurugram': [28.494, 77.096], 'Sector 15, Gurugram': [28.459, 77.04], 'Noida Sector 62, Noida': [28.62, 77.36] };
const data: Record<string, any[]> = {
  sect: [{ id: 1, name: 'Sector 24', city: 'Gurugram' }, { id: 2, name: 'DLF Phase 3', city: 'Gurugram' }, { id: 3, name: 'Sector 15', city: 'Gurugram' }, { id: 4, name: 'Noida Sector 62', city: 'Noida', borders: ['1'] }],
};
const patches: any[] = [];
const store: any = { S: { prof: { gmapsKey: 'KEY' } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a sector has Borders (sectors next to it, searchable, several)', () => {
  expect(C.sect.f.find((f) => f.n === 'borders')).toMatchObject({ t: 'ref', ref: 'sect', many: true, search: true });
  expect(nearestOf('a', { a: { lat: 28.49, lon: 77.09 }, b: { lat: 28.494, lon: 77.096 }, c: { lat: 28.62, lon: 77.36 } }).map((x) => x.id)).toEqual(['b']);
});

it('the Borders column shows the nearest sectors found with Google Maps, and ✓ Keep saves them', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { setMapsKey } = await import('@/lib/geo');
  setMapsKey('KEY');
  vi.stubGlobal('fetch', vi.fn(async (_u: string, o: any) => { const q = JSON.parse(o.body).textQuery; const c = coords[q]; return { ok: true, json: async () => ({ places: c ? [{ location: { latitude: c[0], longitude: c[1] } }] : [] }) }; }));
  localStorage.removeItem('lifemgr-geo'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Sector/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const row = (n: string) => [...el.querySelectorAll('tbody tr')].find((tr) => (tr.querySelector('td.tname')?.textContent || '').includes(n))!;
  expect(row('Sector 24').textContent).toMatch(/Nearest:DLF Phase 3 \(Gurugram\) \(~\d/);
  // one per line
  expect(row('Sector 24').querySelectorAll('.borders-list li').length).toBeGreaterThan(0);
  expect(row('Sector 24').textContent).not.toContain('Noida');
  // one with borders kept shows them
  expect(row('Noida Sector 62').textContent).toContain('🧭 Sector 24 (Gurugram)');
  await act(async () => { (row('Sector 24').querySelector('button[title="Keep these as its borders"]') as HTMLButtonElement).click(); });
  expect(patches.at(-1)[2].borders[0]).toBe('2');
  vi.unstubAllGlobals();
});
