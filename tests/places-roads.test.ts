// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }, { id: 11, name: 'DLF Phase 3', city: 'Gurugram' }],
  road: [{ id: 20, name: 'MG Road', city: 'Gurugram', sects: ['10', '11'] }, { id: 21, name: 'NH 48', city: 'Gurugram', sects: ['10'] }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a road has a name, city and the sectors / localities it passes through (several)', () => {
  expect(C.road.f.map((f) => f.n)).toEqual(['name', 'photo', 'city', 'sects', 'loc', 'notes']);
  expect(C.road.f.find((f) => f.n === 'sects')).toMatchObject({ t: 'ref', ref: 'sect', many: true });
});

it('Places has a 🛣️ Roads tab, and each sector lists its roads', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-road', 'table'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  expect(tab(/🛣️ Roads \(2\)/)).toBeTruthy();
  await act(async () => { tab(/Roads/).click(); });
  expect(el.textContent).toContain('MG Road');
  expect(el.textContent).toContain('NH 48');
  await act(async () => { tab(/Sector/).click(); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Sector 24'))!;
  expect(row.textContent).toContain('🛣️ 2');
  expect(row.textContent).toContain('MG Road, NH 48');
});
