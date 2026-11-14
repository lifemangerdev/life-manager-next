// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { geoError } from '@/lib/distance';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const link = (lat: number, lon: number) => `https://www.google.com/maps/@${lat},${lon},17z/data=!3d${lat}!4d${lon}`;
const data: Record<string, any[]> = { hotel: [{ id: 1, name: 'North Hotel', addr: link(28.52, 77.03) }] };
const store: any = { S: { prof: { gmapsKey: 'KEY' }, weatherLoc: { name: 'Gurugram', lat: 28.46, lon: 77.03 } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('says why the location failed and what to do', () => {
  expect(geoError(1)).toMatch(/blocked/);
  expect(geoError(2)).toMatch(/couldn’t find/);
  expect(geoError(3)).toMatch(/too long/);
});

it('blocked location: falls back to the Weather location; 📍 Set my location uses a typed place (found with Google)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (_ok: any, no: any) => no({ code: 1 }) } });
  vi.stubGlobal('fetch', vi.fn(async (u: string, o: any) => {
    if (String(u).includes('places:searchText')) return { ok: true, json: async () => ({ places: [{ location: { latitude: 28.50, longitude: 77.09 } }] }) };
    return { ok: false, status: 403, json: async () => ({}) };
  }));
  const { setMapsKey } = await import('@/lib/geo'); setMapsKey('KEY');
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-here'); localStorage.removeItem('lifemgr-dist'); localStorage.setItem('lifemgr-view-hotel', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 40)); });
  expect(el.querySelector('.dist-bar')!.textContent).toContain('Weather location: Gurugram');
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Hotels/.test(b.textContent || '')) as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 40)); });
  expect([...el.querySelectorAll('tbody tr')][0].textContent).toMatch(/~\d/);
  // set my own
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '📍 Set my location') as HTMLButtonElement).click(); });
  const box = el.querySelector('input[aria-label="Your location"]') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(box, 'Cyber City, Gurugram'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (box.closest('form') as HTMLFormElement).requestSubmit(); await new Promise((r) => setTimeout(r, 40)); });
  expect(el.querySelector('.dist-bar')!.textContent).toContain('Set by you: Cyber City, Gurugram');
  expect(JSON.parse(localStorage.getItem('lifemgr-here')!)).toMatchObject({ lat: 28.5, lon: 77.09 });
  vi.unstubAllGlobals();
});

it('Settings › Default location is used before the Weather location when the device can’t say', async () => {
  store.S = { ...store.S, prof: { gmapsKey: 'KEY', defLoc: { label: 'Home, Sector 15', lat: 28.45, lon: 77.04 } } };
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (_ok: any, no: any) => no({ code: 2 }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-here');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 40)); });
  expect(el.querySelector('.dist-bar')!.textContent).toContain('Default location: Home, Sector 15');
  vi.unstubAllGlobals();
});

it('Settings has a 📍 Default location card that suggests places from Google while typing, and saves one', async () => {
  const saved: any[] = [];
  store.setKey = (k: string, v: any) => saved.push([k, v]);
  store.S = { ...store.S, prof: { gmapsKey: 'KEY' } };
  vi.stubGlobal('fetch', vi.fn(async (u: string) => String(u).includes('autocomplete')
    ? { ok: true, json: async () => ({ suggestions: [{ placePrediction: { text: { text: 'Cyber City, DLF Phase 2, Gurugram' } } }] }) }
    : { ok: true, json: async () => ({ places: [{ location: { latitude: 28.5, longitude: 77.1 } }] }) }));
  localStorage.removeItem('lifemgr-geo');
  const { Settings } = await import('@/components/pages/settings');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Settings)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /🗂️ All/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const box = el.querySelector('input[aria-label="Default location"]') as HTMLInputElement;
  expect(box).not.toBeNull();
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(box, 'Cyber City'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
  expect(el.textContent).toContain('Cyber City, DLF Phase 2, Gurugram'); // a Google suggestion
  await act(async () => { (box.closest('form') as HTMLFormElement).requestSubmit(); await new Promise((r) => setTimeout(r, 30)); });
  expect(saved.at(-1)).toEqual(['prof', expect.objectContaining({ defLoc: { label: 'Cyber City', lat: 28.5, lon: 77.1 } })]);
  vi.unstubAllGlobals();
});
