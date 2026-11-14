// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { fmtDist, lineMetres, roadDistances } from '@/lib/distance';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const LINK = 'https://www.google.com/maps/place/Ambience+Mall/@28.5049,77.0966,17z/data=!3d28.5049!4d77.0966';
const data: Record<string, any[]> = {
  mall: [{ id: 1, name: 'Ambience Mall', loc: LINK }, { id: 2, name: 'No location' }, { id: 3, name: 'CyberHub', addr: 'DLF CyberHub, Gurugram' }],
};
const store: any = { S: { prof: { gmapsKey: 'KEY' } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('formats distances, and works out a straight line', () => {
  expect(fmtDist({ m: 12400, s: 1500 })).toBe('12 km · 25 min');
  expect(fmtDist({ m: 3140, approx: true })).toBe('~3.1 km');
  expect(fmtDist({ m: 850 })).toBe('850 m');
  expect(Math.round(lineMetres({ lat: 28.5, lon: 77.0 }, { lat: 28.6, lon: 77.0 }) / 100) / 10).toBe(11.1);
});

it('asks Google Routes for the road distance: coordinates from a maps link, else the address', async () => {
  const fetch = vi.fn(async (_u: string, o: any) => ({ ok: true, json: async () => JSON.parse(o.body).destinations.map((_: any, i: number) => ({ originIndex: 0, destinationIndex: i, condition: 'ROUTE_EXISTS', distanceMeters: 5000 + i * 1000, duration: `${600 + i * 60}s` })) }));
  vi.stubGlobal('fetch', fetch);
  const got = await roadDistances({ lat: 28.4, lon: 77.0 }, [{ at: { lat: 28.5, lon: 77.1 } }, { text: 'DLF CyberHub, Gurugram' }], 'KEY');
  expect(got).toEqual([{ m: 5000, s: 600 }, { m: 6000, s: 660 }]);
  const body = JSON.parse(fetch.mock.calls[0][1].body);
  expect(body.destinations[0].waypoint.location.latLng).toEqual({ latitude: 28.5, longitude: 77.1 });
  expect(body.destinations[1].waypoint.address).toBe('DLF CyberHub, Gurugram');
  expect(fetch.mock.calls[0][1].headers['X-Goog-Api-Key']).toBe('KEY');
  vi.unstubAllGlobals();
});

it('Places: 📍 Show distances asks for your location once, then each place shows its distance (straight line if Google fails)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.4595, longitude: 77.0266 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({ error: { message: 'Routes API not enabled' } }) })));
  localStorage.removeItem('lifemgr-dist-on'); localStorage.removeItem('lifemgr-dist'); localStorage.setItem('lifemgr-view-mall', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Malls/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const btn = [...el.querySelectorAll('button')].find((b) => /Show distances/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { btn.click(); await new Promise((r) => setTimeout(r, 30)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  expect(localStorage.getItem('lifemgr-dist-on')).toBe('1');
  const row = (n: string) => [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes(n))!.textContent || '';
  expect(row('Ambience Mall')).toMatch(/~\d+(\.\d)? km/);
  expect(row('No location')).toContain('—');
  // an address Google couldn't measure: ? (not —)
  expect(row('CyberHub')).toContain('?');
  vi.unstubAllGlobals();
});
