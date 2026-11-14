// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sect: [{ id: 10, name: 'DLF Phase 3', city: 'Gurugram' }] };
const added: any[] = [], patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add(k: string, r: any) { added.push([k, r]); }, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
afterEach(() => vi.unstubAllGlobals());

const google = (area: string, city: string) => vi.fn(async () => ({ ok: true, json: async () => ({ places: [{ addressComponents: [{ longText: area, types: ['sublocality_level_1', 'sublocality'] }, { longText: city, types: ['locality'] }] }] }) }));

async function run(k: string, row: any) {
  const { useAutoSect } = await import('@/components/pages/lists');
  let fn: any;
  const P = () => { fn = useAutoSect(); return null; };
  await act(async () => { createRoot(document.createElement('div')).render(h(P)); });
  await fn(k, row);
}

it('an address searched with Google links the saved row to the sector it is in (matched by name)', async () => {
  const { setMapsKey } = await import('@/lib/geo'); setMapsKey('KEY');
  vi.stubGlobal('fetch', google('DLF Phase 3', 'Gurugram'));
  await run('bldg', { id: 1, addr: 'S Block, DLF Phase 3, Gurugram' });
  expect(patches.at(-1)).toEqual(['bldg', 1, { sect: ['10'] }]);
  expect(added).toEqual([]);
});

it('a new area becomes a new sector / locality, with its city; a picked sector is left alone', async () => {
  vi.stubGlobal('fetch', google('Sector 15', 'Gurugram'));
  await run('hotel', { id: 2, addr: 'Sector 15, Gurugram' });
  expect(added.at(-1)[0]).toBe('sect');
  expect(added.at(-1)[1]).toMatchObject({ name: 'Sector 15', city: 'Gurugram' });
  expect(patches.at(-1)).toEqual(['hotel', 2, { sect: String(added.at(-1)[1].id) }]);
  const n = patches.length;
  await run('hotel', { id: 3, addr: 'Somewhere', sect: '10' });
  expect(patches.length).toBe(n);
});

it('saving an address fills city, state, country and PIN code from Google; a changed address updates them, otherwise only empty ones', async () => {
  const { setMapsKey } = await import('@/lib/geo'); setMapsKey('KEY');
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ places: [{ addressComponents: [
    { longText: 'Gurugram', types: ['locality'] }, { longText: 'Haryana', types: ['administrative_area_level_1'] }, { longText: 'India', types: ['country'] }, { longText: '122002', types: ['postal_code'] }] }] }) })));
  const { useFillRegion } = await import('@/components/pages/lists');
  let fill: any;
  const P = () => { fill = useFillRegion(); return null; };
  await act(async () => { createRoot(document.createElement('div')).render(h(P)); });
  await fill('hotel', { id: 5, addr: 'Cyber City, Gurugram' });
  expect(patches.at(-1)).toEqual(['hotel', 5, { city: 'Gurugram', state: 'Haryana', country: 'India', pin: '122002' }]);
  // same address, a typed city kept; only the empty PIN filled
  await fill('hotel', { id: 6, addr: 'Cyber City', city: 'Gurgaon', state: 'Haryana', country: 'India' }, { addr: 'Cyber City' });
  expect(patches.at(-1)).toEqual(['hotel', 6, { pin: '122002' }]);
});
