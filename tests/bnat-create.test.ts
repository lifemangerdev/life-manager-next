// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: [string, any][] = [];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: () => [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('🏭 a vendor’s Business nature can create a new one in Lists › Business natures', async () => {
  const { Combo } = await import('@/components/Crud');
  const { C } = await import('@/lib/config');
  const f = C.ven.f.find((x) => x.n === 'bnature')!;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('form', null, h(Combo, { f, k: 'ven', initial: '' }))); });
  const inp = el.querySelector('input[name=bnature]') as HTMLInputElement;
  await act(async () => { inp.focus(); inp.dispatchEvent(new MouseEvent('click', { bubbles: true })); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inp, 'Drone maker'); inp.dispatchEvent(new Event('input', { bubbles: true })); });
  const opt = [...el.querySelectorAll('li, button')].find((x) => /Drone maker/.test(x.textContent || '') && /business nature/.test(x.textContent || '')) as HTMLElement;
  expect(opt).toBeTruthy();
  await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect(added.find(([k]) => k === 'bnat')?.[1].name).toBe('Drone maker');
  expect(inp.value).toBe('Drone maker');
});

it('🏭 a vendor can have several business natures; a new one typed there is added to Lists › Business natures', async () => {
  added.length = 0;
  const { Chips } = await import('@/components/Crud');
  const { C, naturesOf } = await import('@/lib/config');
  const f = C.ven.f.find((x) => x.n === 'bnature')!;
  expect(f.t).toBe('chips');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('form', null, h(Chips, { f, k: 'ven', initial: ['Retailer'] }))); });
  const inp = el.querySelector('.chips input:not([type=hidden])') as HTMLInputElement;
  await act(async () => { inp.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inp, 'Drone maker'); inp.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  expect([...el.querySelectorAll('input[type=hidden][name=bnature]')].map((x) => (x as HTMLInputElement).value)).toEqual(['Retailer', 'Drone maker']);
  expect(added.find(([k]) => k === 'bnat')?.[1].name).toBe('Drone maker');
  // one saved before stays one
  expect(naturesOf('Retailer')).toEqual(['Retailer']);
  expect(naturesOf(['Retailer', ' Wholesaler ', ''])).toEqual(['Retailer', 'Wholesaler']);
});
