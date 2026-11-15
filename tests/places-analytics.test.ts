// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 's1', name: 'Sector 24', city: 'Gurugram' }],
  ven: [{ id: 'v1', name: 'DLF' }],
  bldg: [
    { id: 1, name: 'Tower A', city: 'Gurugram', sect: ['s1'], dev: 'v1', pstat: 'Completion › Completed', addr: 'DLF Cyber City', eclass: ['Upper class'] },
    { id: 2, name: 'Tower B', city: 'Gurugram', sect: [], pstat: 'Selling and construction › Delayed', addr: 'Golf Course Road', photo: { id: 9 } },
  ],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📊 a Places tab’s analytics count by its own fields, and by how far and which way they are', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { PlacesAnalytics } = await import('@/components/pages/placesAnalytics');
  const here = { lat: 28.45, lon: 77.02 };
  const dist = { on: true, here, has: (r: any) => !!r.addr, get: (r: any) => (r.id === 1 ? { m: 3000, to: { lat: 28.5, lon: 77.02 } } : { m: 12000, to: { lat: 28.45, lon: 77.1 } }) };
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(PlacesAnalytics, { k: 'bldg', rows: data.bldg, dist, noun: 'office buildings' })); });
  const text = el.textContent || '';
  for (const t of ['With an address', '2 of 2', 'With a photo', '1 of 2', 'Nearest', 'Tower A', 'By distance from you', 'By direction from you', 'Status: by stage', 'By real estate developer', 'By sector / locality', 'Nearest to you']) expect(text, t).toContain(t);
});

it('📊 the Everything view counts by kind', async () => {
  const { PlacesAnalytics } = await import('@/components/pages/placesAnalytics');
  const el = document.createElement('div'); document.body.append(el);
  const rows = [{ id: 1, name: 'A', __k: 'bldg' }, { id: 2, title: 'B', __k: 'plc' }];
  await act(async () => { createRoot(el).render(h(PlacesAnalytics, { k: 'all', rows, noun: 'places', kinds: [['plc', '📍', 'Place'], ['bldg', '🏢', 'Office building']] })); });
  expect(el.textContent).toContain('By kind');
});
