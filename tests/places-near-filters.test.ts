// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const link = (lat: number, lon: number) => `https://www.google.com/maps/@${lat},${lon},17z/data=!3d${lat}!4d${lon}`;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram', loc: link(28.47, 77.03) }],
  school: [{ id: 1, name: 'Near North', addr: link(28.465, 77.03) }, { id: 2, name: 'Far North', addr: link(28.56, 77.03) }, { id: 3, name: 'Near East', addr: link(28.46, 77.036) }, { id: 4, name: 'No address' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Places filters (in each tab’s Filter panel): within a distance and / or in some directions; the sector page opens from the table', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.46, longitude: 77.03 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-dist'); localStorage.removeItem('lifemgr-places-near'); localStorage.removeItem('lifemgr-here');
  localStorage.setItem('lifemgr-view-school', 'table'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/Schools/).click(); await new Promise((r) => setTimeout(r, 30)); });
  const names = () => [...el.querySelectorAll('tbody td.tname')].map((td) => (td.textContent || '').match(/Near North|Far North|Near East|No address/)?.[0]).sort();
  expect(names()).toEqual(['Far North', 'Near East', 'Near North', 'No address']);
  // the distance / direction filters are in the tab's 🔎 Filter panel
  expect(el.querySelector('select[aria-label="Distance"]')).toBeNull();
  await act(async () => { (el.querySelector('button[aria-expanded]') as HTMLButtonElement).click(); });
  const sel = el.querySelector('.fextra select[aria-label="Distance"]') as HTMLSelectElement;
  await act(async () => { sel.value = '2000'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(names()).toEqual(['Near East', 'Near North']);
  await act(async () => { ([...el.querySelectorAll('.near-dirs button')].find((b) => b.getAttribute('title') === 'North') as HTMLButtonElement).click(); });
  expect(names()).toEqual(['Near North']);
  await act(async () => { ([...el.querySelectorAll('.near-filters button')].find((b) => b.textContent === '✕ Clear') as HTMLButtonElement).click(); });
  expect(names()).toHaveLength(4);
  // the sector page from the table
  await act(async () => { tab(/Sector/).click(); });
  await act(async () => { (el.querySelector('tbody td.tname .name-open') as HTMLButtonElement).click(); });
  expect(el.ownerDocument.querySelector('.sect-page')).not.toBeNull();
  vi.unstubAllGlobals();
});

it('🧭 By direction: a single place opens its own page (not the edit form)', async () => {
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.46, longitude: 77.03 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-places-near');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Schools/.test(b.textContent || '')) as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 30)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /By direction/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const dot = [...el.querySelectorAll('.dm-pt')].find((g) => /Near North/.test(g.querySelector('title')?.textContent || '')) as Element;
  await act(async () => { dot.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  const page = el.ownerDocument.querySelector('.sect-page');
  expect(page).not.toBeNull();
  expect(el.ownerDocument.body.textContent).toContain('Near North');
  expect(el.ownerDocument.body.textContent).toMatch(/of you/);
  expect(el.ownerDocument.body.textContent).not.toContain('Edit school');
  vi.unstubAllGlobals();
});
