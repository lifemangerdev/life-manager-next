import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import { C } from '@/lib/config';

afterEach(() => vi.unstubAllGlobals());

it('no map service other than Google is called anywhere in the app', () => {
  for (const f of ['lib/geo.ts', 'lib/distance.ts', 'components/Crud.tsx', 'components/Weather.tsx', 'components/pages/lists.tsx', 'components/pages/people.tsx']) {
    const src = readFileSync(f, 'utf8');
    expect(src, f).not.toMatch(/nominatim|openstreetmap|geocoding-api\.open-meteo/i);
  }
});

it('city / state / country come from Google Places (address components)', async () => {
  const geo = await import('@/lib/geo');
  geo.setMapsKey('KEY');
  const fetch = vi.fn(async (_u: string, _o?: any) => ({ ok: true, json: async () => ({ places: [{ addressComponents: [
    { longText: 'Gurugram', types: ['locality', 'political'] }, { longText: 'Haryana', types: ['administrative_area_level_1'] }, { longText: 'India', types: ['country'] }] }] }) }));
  vi.stubGlobal('fetch', fetch);
  expect(await geo.regionOfPlace('DLF CyberHub')).toEqual({ city: 'Gurugram', state: 'Haryana', country: 'India' });
  expect(String(fetch.mock.calls[0][0])).toBe('https://places.googleapis.com/v1/places:searchText');
  // a map link with coordinates: the nearest place
  await geo.regionOfPlace('https://www.google.com/maps/@28.49,77.09,17z');
  expect(String(fetch.mock.calls[1][0])).toBe('https://places.googleapis.com/v1/places:searchNearby');
  // no key: nothing is looked up
  geo.setMapsKey('');
  fetch.mockClear();
  expect(await geo.regionOfPlace('Somewhere')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it('a typed address is placed with Google for the straight-line distance', async () => {
  const geo = await import('@/lib/geo');
  geo.setMapsKey('KEY');
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ places: [{ location: { latitude: 28.5, longitude: 77.1 } }] }) })));
  const { coordsOf } = await import('@/lib/distance');
  const mem: Record<string, string> = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } });
  expect(await coordsOf('DLF CyberHub, Gurugram')).toEqual({ lat: 28.5, lon: 77.1 });
});

it('the Residentials form calls its first field Name', () => {
  expect(C.soc.f[0]).toMatchObject({ n: 'name', l: 'Name' });
});
