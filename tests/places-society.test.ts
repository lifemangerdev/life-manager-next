// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }],
  road: [{ id: 30, name: 'MG Road', city: 'Gurugram', sects: ['10'] }],
  soc: [{ id: 40, name: 'Belvedere Park', sect: '10', road: '30', towers: 12, flats: 600 }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a residential society is in a sector / locality and on a road', () => {
  expect(C.soc.f.map((f) => f.n)).toEqual(['name', 'photo', 'sect', 'road', 'towers', 'flats', 'loc', 'notes']);
  expect(C.soc.f.find((f) => f.n === 'sect')).toMatchObject({ t: 'ref', ref: 'sect', addNew: 'sector' });
  expect(C.soc.f.find((f) => f.n === 'road')).toMatchObject({ t: 'ref', ref: 'road', addNew: 'road' });
});

it('Places has a 🏡 Residential society tab, and each sector lists its societies', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-soc', 'table'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/🏡 Residential society \(1\)/).click(); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Belvedere Park'))!;
  expect(row.textContent).toContain('Sector 24');
  expect(row.textContent).toContain('MG Road');
  await act(async () => { tab(/Sector/).click(); });
  expect([...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Sector 24'))!.textContent).toContain('🏡 1 · Belvedere Park');
});
