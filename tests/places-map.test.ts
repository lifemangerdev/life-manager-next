// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const link = (lat: number, lon: number) => `https://www.google.com/maps/@${lat},${lon},17z/data=!3d${lat}!4d${lon}`;
const data: Record<string, any[]> = { hotel: [{ id: 1, name: 'Oberoi', addr: link(28.50, 77.08) }, { id: 2, name: 'Taj', addr: link(28.45, 77.02) }, { id: 3, name: 'No address' }] };
const store: any = { S: { prof: { gmapsKey: 'KEY' } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

// a stand-in for the Google Maps JavaScript API
let maps = 0; const markers: any[] = [];
class Marker { opts: any; map: any; fn: any; constructor(o: any) { this.opts = o; this.map = o.map; markers.push(this); } setMap(m: any) { this.map = m; } getPosition() { return this.opts.position; } addListener(_: string, fn: any) { this.fn = fn; } }
(window as any).google = { maps: {
  Map: class { constructor() { maps++; } fitBounds() {} setCenter() {} setZoom() {} },
  Marker, LatLngBounds: class { extend() {} }, SymbolPath: { CIRCLE: 0 },
  InfoWindow: class { content: any; setContent(c: any) { this.content = c; document.body.append(c); } open() {} close() {} },
} };

it('🗺️ Map: your places as pins (and you), one map for the visit; a pin shows its name, which opens the place page', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.46, longitude: 77.03 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-dist'); localStorage.removeItem('lifemgr-places-near');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  const btn = (re: RegExp) => [...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { btn(/🗺️ Map/).click(); await new Promise((r) => setTimeout(r, 40)); });
  expect(maps).toBe(1);
  const onMap = markers.filter((m) => m.map);
  expect(onMap.map((m) => m.opts.title).sort()).toEqual(['Oberoi', 'Taj', 'You']);
  expect(el.textContent).toContain('2 on the map · 1 without a location');
  // switching views and back reuses the same map
  await act(async () => { btn(/📋 Table/).click(); });
  await act(async () => { btn(/🗺️ Map/).click(); await new Promise((r) => setTimeout(r, 40)); });
  expect(maps).toBe(1);
  // a pin: its card, whose name opens the place page
  const taj = markers.filter((m) => m.map).find((m) => m.opts.title === 'Taj');
  await act(async () => { taj.fn(); });
  await act(async () => { ([...document.querySelectorAll('.gmap-card button')].find((b) => b.textContent === 'Taj') as HTMLButtonElement).click(); });
  expect(document.querySelector('.sect-page')).not.toBeNull();
  vi.unstubAllGlobals();
});
