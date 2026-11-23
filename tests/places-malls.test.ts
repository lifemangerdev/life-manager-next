// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }],
  ven: [{ id: 30, name: 'Zara' }, { id: 31, name: 'PVR' }],
  mall: [{ id: 1, name: 'Ambience Mall', hours: '10 am – 10 pm', shops: ['30', '31'], parking: true, sect: '10' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a mall: opening hours, shops inside (from Organization), parking, and where it is', () => {
  expect(C.mall.sections).toEqual([['📝 Main', ['name', 'eclass', 'status', 'dev', 'hours', 'shops', 'parking', 'phone', 'phoneWho', 'web', 'addr', 'city', 'state', 'country', 'pin', 'sect', 'road']], ['🗂️ Other', ['photo', '__pics', 'tags', 'notes']]]);
  expect(C.mall.f.find((f) => f.n === 'shops')).toMatchObject({ t: 'ref', ref: 'ven', many: true, search: true });
});

it('Places has a 🛍️ Malls tab showing its shops by name', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-mall', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /🛍️ Malls \(1\)/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes('Ambience Mall'))!.textContent || '';
  expect(row).toContain('10 am – 10 pm');
  expect(row).toContain('Zara');
  expect(row).toContain('PVR');
  expect(row).toContain('Sector 24');
});
