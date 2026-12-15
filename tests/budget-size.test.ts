// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { netWeightText, sizeText } from '@/lib/util';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Shelf', share: 'Personal', kind: 'Goods', dimL: 80, dimW: 30, dimH: 120, dimU: 'cm', wt: 12 }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('writes size and weight from what was given', () => {
  expect(sizeText(rows.bud[0])).toBe('80 × 30 × 120 cm · 12 kg net');
  expect(sizeText({ dimL: 2, dimU: 'm' })).toBe('2 m');
  expect(sizeText({ wt: 500, wtU: 'g' })).toBe('500 g net');
  expect(netWeightText({ wt: 500, wtU: 'g' })).toBe('500 g net');
  expect(netWeightText({ gross: 1.6, tare: 0.1, wtU: 'kg' })).toBe('1.5 kg net');
  expect(netWeightText({})).toBe('');
  expect(sizeText({})).toBe('');
});

it('asks length, width, height and weight for goods, not for a service', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud as any, { k: 'bud', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  for (const n of ['dimL', 'dimW', 'dimH', 'dimU', 'wt', 'wtU']) expect(el.querySelector(`[name="${n}"]`), n).toBeTruthy();
  const kind = el.querySelector('[name="kind"]') as HTMLSelectElement;
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  await act(async () => { set.call(kind, 'Service'); kind.dispatchEvent(new Event('change', { bubbles: true })); });
  expect((el.querySelector('[data-f="dimH"]') as HTMLElement).hidden).toBe(true);
  await act(async () => { root.unmount(); });
  const { Budget } = await import('@/components/pages/finance');
  const el2 = document.createElement('div'); document.body.append(el2);
  const r2 = createRoot(el2);
  await act(async () => { r2.render(h(Budget)); });
  expect(el2.textContent).toContain('80 × 30 × 120 cm · 12 kg net');
  expect(el2.textContent).toContain('Shelf (12 kg net)');
  await act(async () => { r2.unmount(); });
});

it('⚖️ gross, tare and net weight (net from gross − tare); 💧 net volume and 🧴 capacity, apart', () => {
  expect(sizeText({ gross: 1.6, tare: 0.1, wtU: 'kg' })).toBe('1.5 kg net · 1.6 kg gross');
  expect(sizeText({ netVol: 1, vol: 1.2, volU: 'litre', gross: 1.08, tare: 0.08, wtU: 'kg' })).toBe('1 kg net · 1 litre net volume · 1.2 litre capacity · 1.08 kg gross');
  expect(sizeText({ vol: 500, volU: 'ml' })).toBe('500 ml capacity');
  const ns = C.bud.f.map((f) => f.n);
  for (const n of ['gross', 'tare', 'wt', 'vol', 'netVol', 'volU']) expect(ns, n).toContain(n);
  expect(C.bud.f.find((f) => f.n === 'wt')!.l).toBe('Net weight');
  expect(C.bud.f.find((f) => f.n === 'vol')!.l).toBe('Volume (capacity)');
});
