// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🟢 a co-working space asks its operational status, in Main, after the brand', async () => {
  const { flatOptions, Crud } = await import('@/components/Crud');
  const f = C.cowork.f.find((x) => x.n === 'opStat')!;
  expect(flatOptions(f.o!).map((o) => o.v)).toEqual(['Coming soon', 'Operational', 'Operational › Seats available', 'Operational › Center filled', 'Temporarily closed', 'Permanently closed']);
  expect(C.cowork.sections![0][1].slice(0, 4)).toEqual(['name', 'status', 'brand', 'opStat']);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'cowork' })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const sel = document.querySelector('select[name="opStat"]') as HTMLSelectElement;
  expect([...sel.options].map((o) => o.value)).toEqual(expect.arrayContaining(['Operational', 'Operational › Center filled', 'Permanently closed']));
});

it('💻 co-working spaces read “Name (locality, city)”, website before email', async () => {
  const ns = C.cowork.f.map((f) => f.n);
  expect(ns.indexOf('web')).toBeLessThan(ns.indexOf('email'));
  store.list = (k: string) => (k === 'cowork' ? [{ id: 1, name: 'WeWork Cyber Hub', sect: 5, city: 'Gurugram', web: 'https://wework.co.in', email: 'hi@wework.co.in' }] : k === 'sect' ? [{ id: 5, name: 'DLF Phase 2' }] : []);
  localStorage.setItem('lifemgr-view-cowork', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role=tab]')].find((b) => /Co-working/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('WeWork Cyber Hub (DLF Phase 2, Gurugram)');
  const heads = [...el.querySelectorAll('th')].map((t) => t.textContent || '');
  expect(heads.findIndex((t) => /Website/.test(t))).toBeLessThan(heads.findIndex((t) => /Email/.test(t)));
});
