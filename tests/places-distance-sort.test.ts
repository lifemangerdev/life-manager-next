// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const link = (lat: number, lon: number) => `https://www.google.com/maps/@${lat},${lon},17z/data=!3d${lat}!4d${lon}`;
const data: Record<string, any[]> = {
  hotel: [{ id: 1, name: 'Far', addr: link(28.70, 77.10) }, { id: 2, name: 'Near', addr: link(28.46, 77.03) }, { id: 3, name: 'Middle', addr: link(28.55, 77.05) }, { id: 4, name: 'Nowhere' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Places lists sort by distance, nearest or farthest first (no distance last), in a tab and in Everything', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.4595, longitude: 77.0266 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-dist'); localStorage.setItem('lifemgr-view-hotel', 'table'); localStorage.removeItem('lifemgr-sort-hotel');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  // Everything
  const all = () => [...el.querySelectorAll('table.all-places tbody td.tname')].map((td) => td.textContent);
  const pick = async (sel: HTMLSelectElement, v: string) => act(async () => { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  await pick(el.querySelector('select[aria-label="Sort"]') as HTMLSelectElement, 'asc');
  expect(all()).toEqual(['Near', 'Middle', 'Far', 'Nowhere']);
  await pick(el.querySelector('select[aria-label="Sort"]') as HTMLSelectElement, 'desc');
  expect(all()).toEqual(['Far', 'Middle', 'Near', 'Nowhere']);
  // the Hotels tab's own sort
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Hotels/.test(b.textContent || '')) as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 30)); });
  const sel = el.querySelector('select.sortsel') as HTMLSelectElement;
  const labels = [...sel.options].map((o) => o.textContent || '');
  expect(labels.some((l) => l.endsWith('Distance (nearest first)'))).toBe(true);
  expect(labels.some((l) => l.endsWith('Distance (farthest first)'))).toBe(true);
  const names = () => [...el.querySelectorAll('tbody td.tname')].map((td) => (td.textContent || '').match(/Far|Near|Middle|Nowhere/)?.[0]);
  await pick(sel, 'c:dist-asc');
  expect(names()).toEqual(['Near', 'Middle', 'Far', 'Nowhere']);
  await pick(sel, 'c:dist-desc');
  expect(names()).toEqual(['Far', 'Middle', 'Near', 'Nowhere']);
  vi.unstubAllGlobals();
});
