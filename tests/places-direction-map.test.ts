// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { bearing } from '@/lib/distance';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const link = (lat: number, lon: number) => `https://www.google.com/maps/@${lat},${lon},17z/data=!3d${lat}!4d${lon}`;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }, { id: 11, name: 'S Block', city: 'Gurugram' }, { id: 12, name: 'U Block', city: 'Gurugram' }],
  hotel: [{ id: 1, name: 'North Hotel', addr: link(28.52, 77.03) }, { id: 2, name: 'East Hotel', addr: link(28.46, 77.10) }],
  school: [{ id: 3, name: 'South School', addr: link(28.40, 77.03) }, { id: 4, name: 'No address school' }],
};
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('bearing: degrees clockwise from North', () => {
  expect(Math.round(bearing({ lat: 28.46, lon: 77.03 }, { lat: 28.52, lon: 77.03 }))).toBe(0);
  expect(Math.round(bearing({ lat: 28.46, lon: 77.03 }, { lat: 28.46, lon: 77.10 }))).toBe(90);
});

it('🧭 By direction: places around you on a compass (North up), in Everything and in each tab; click opens', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.46, longitude: 77.03 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-dist'); localStorage.removeItem('lifemgr-places-view');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '🧭 By direction') as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 30)); });
  const svg = el.querySelector('.dirmap svg')!;
  expect(svg).not.toBeNull();
  const pts = [...svg.querySelectorAll('.dm-pt')];
  expect(pts.map((g) => g.querySelector('text.dm-l')!.textContent).sort()).toEqual(['East Hotel', 'North Hotel', 'South School']);
  const pos = (n: string) => { const c = pts.find((g) => g.querySelector('text.dm-l')!.textContent === n)!.querySelector('circle')!; return [+c.getAttribute('cx')!, +c.getAttribute('cy')!]; };
  expect(pos('North Hotel')[1]).toBeLessThan(300); // above you
  expect(pos('South School')[1]).toBeGreaterThan(300); // below you
  expect(pos('East Hotel')[0]).toBeGreaterThan(300); // to the right
  expect(el.querySelector('.dirmap .clegend')!.textContent).toContain('Hotel');
  // each dot has its kind's icon, on a tinted compass face
  expect(pts.map((g) => g.querySelector('text.dm-ic')!.textContent).sort()).toEqual(['🏨', '🏨', '🏫']);
  expect(svg.querySelector('.dm-face')).not.toBeNull();
  expect(el.textContent).toContain('1 without a location');
  // a click opens its page
  await act(async () => { (pts.find((g) => g.querySelector('text.dm-l')!.textContent === 'South School') as any).dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  // it opens the place's own page
  expect(el.ownerDocument.querySelector('.sect-page')).not.toBeNull();
  expect(el.ownerDocument.body.textContent).toContain('South School');
  await act(async () => { (el.ownerDocument.querySelector('.fullv-bar button') as HTMLButtonElement).click(); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Schools/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  // the tab has its own By direction view
  expect([...el.querySelectorAll('button')].some((b) => /By direction/.test(b.textContent || ''))).toBe(true);
  vi.unstubAllGlobals();
});

it('bulk ✏️ Set a field offers ↳ Sub-locality of for sectors (not the ticked ones as parent)', async () => {
  const { BulkSet } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(BulkSet, { k: 'sect', rows: [data.sect[1], data.sect[2]] })); });
  const field = el.querySelector('select[aria-label="Field to set"]') as HTMLSelectElement;
  expect([...field.options].some((o) => /Sub-locality of/.test(o.textContent || ''))).toBe(true);
  await act(async () => { field.value = 'parent'; field.dispatchEvent(new Event('change', { bubbles: true })); });
  // 🔎 a searchable dropdown of the choices
  const box = el.querySelector('.bulkset-pick [role="combobox"]') as HTMLInputElement;
  await act(async () => { box.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  const opts = [...el.querySelectorAll('.bulkset-pick [role="option"]')] as HTMLElement[];
  expect(opts.map((o) => (o.textContent || '').replace(/✓$/, '')).filter((t) => t !== '— (clear)')).toEqual(['Sector 24 (Gurugram)']);
  await act(async () => { opts.find((o) => /Sector 24/.test(o.textContent || ''))!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Set on 2') as HTMLButtonElement).click(); });
  expect(patches.slice(-2).map(([k, id, c]) => [k, id, c.parent])).toEqual([['sect', 11, '10'], ['sect', 12, '10']]);
});
