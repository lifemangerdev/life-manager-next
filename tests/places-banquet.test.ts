// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { banq: [{ id: 1, name: 'Heritage Village Resort', kind: 'Resort', cap: 400, city: 'Manesar' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🎉 Places: Banquet hall / Resort is a place type, with its own tab', async () => {
  expect(C.plc.f.find((f) => f.n === 'ptype')!.o).toContain('Banquet hall / Resort');
  expect(C.banq.f.map((f) => f.n)).toEqual(expect.arrayContaining(['name', 'kind', 'cap', 'price', 'priceFor', 'photo', 'notes']));
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-banq', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = [...el.querySelectorAll('[role=tab]')].find((b) => /Banquet halls \/ resorts \(1\)/.test(b.textContent || '')) as HTMLButtonElement;
  expect(tab).toBeTruthy();
  await act(async () => { tab.click(); });
  expect(el.textContent).toContain('Heritage Village Resort');
  expect([...el.querySelectorAll('button')].some((b) => /Add banquet hall \/ resort/.test(b.textContent || ''))).toBe(true);
});
